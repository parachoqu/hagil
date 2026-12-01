from pathlib import Path
from xml.sax.saxutils import escape
import json, re, hashlib
import pymupdf as fitz
from docx import Document
from lxml import etree
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Flowable, KeepTogether

BASE = Path(__file__).resolve().parent
OUT = BASE.parent
WORD = Path('/home/https/Downloads/Manual do Colaborador - 14.07.25.docx')
PDF = Path('/home/https/Downloads/Manual do colaborador - TEXTO.pdf')
W, H = 420.945, 595.276
LEFT, RIGHT = 43, 35
WIDTH = W - LEFT - RIGHT
NAVY, GREEN = colors.HexColor('#062B4E'), colors.HexColor('#ACD12C')

for name, file in [('Text','LiberationSerif-Regular.ttf'), ('Text-Bold','LiberationSerif-Bold.ttf'), ('Text-Italic','LiberationSerif-Italic.ttf'), ('Text-BoldItalic','LiberationSerif-BoldItalic.ttf')]:
    pdfmetrics.registerFont(TTFont(name, '/usr/share/fonts/truetype/liberation/' + file))
pdfmetrics.registerFontFamily('Text',normal='Text',bold='Text-Bold',italic='Text-Italic',boldItalic='Text-BoldItalic')
pdfmetrics.registerFont(TTFont('Symbols','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
body = ParagraphStyle('Body',fontName='Text',fontSize=10.3,leading=13.5,spaceAfter=5.2,allowWidows=0,allowOrphans=0,splitLongWords=False)
heading = ParagraphStyle('Heading',parent=body,fontName='Text-BoldItalic',fontSize=13.5,leading=16.3,textColor=NAVY,spaceBefore=10,spaceAfter=12,keepWithNext=True)
subheading = ParagraphStyle('Subheading',parent=heading,fontName='Text-Bold',fontSize=11,leading=14,spaceBefore=8,spaceAfter=5)
title = ParagraphStyle('Title',parent=heading,fontSize=20,leading=24,spaceAfter=22)
liststyle = ParagraphStyle('List',parent=body,leftIndent=10,firstLineIndent=-7,spaceAfter=4)
signature = ParagraphStyle('Signature',parent=body,spaceBefore=14,spaceAfter=4)

placements = []
mapping = []

class SourceClip(Flowable):
    def __init__(self, item):
        super().__init__()
        self.item = item
        clip = fitz.Rect(item['clip'])
        self.width = min(WIDTH-12, clip.width, 435*clip.width/clip.height)
        if item.get('kind') == 'illustration':
            self.width = min(self.width, item.get('max_width', 180), 125*clip.width/clip.height)
            self.hAlign = 'CENTER'
        self.height = clip.height * self.width / clip.width
    def draw(self):
        x,y = self.canv.absolutePosition(0,0)
        placements.append(dict(self.item, output_page=self.canv.getPageNumber(), destination=[x,H-y-self.height,x+self.width,H-y]))

class TrackedParagraph(Paragraph):
    def __init__(self, text, style, index=None, **kw):
        super().__init__(text,style,**kw)
        self.source_index=index
    def draw(self):
        if self.source_index is not None:
            mapping.append({'paragraph':self.source_index,'body_page':self.canv.getPageNumber()})
        super().draw()
        if self.style.name == 'Heading':
            self.canv.setStrokeColor(GREEN)
            self.canv.setLineWidth(1.8)
            self.canv.line(0,-4,self.width,-4)

def decoration(c, doc):
    c.saveState()
    page = doc.page + 1
    x = 20 if page % 2 == 0 else W - 20
    c.setStrokeColor(NAVY); c.setLineWidth(5.4); c.line(x,0,x,H)
    c.setFillColor(NAVY); c.roundRect(x-10,20,20,24,3,fill=1,stroke=0)
    c.setFillColor(colors.white); c.setFont('Text-BoldItalic',13); c.drawCentredString(x,26,str(page))
    c.restoreState()

def markup(text):
    result = escape(text).replace('\t',' ')
    for sym in ['✔','▪','•','➢','►']:
        result=result.replace(sym, f'<font name="Symbols">{sym}</font>')
    result=result.replace('\uf0d8','<font name="Symbols">➢</font>').replace('\uf0b7','<font name="Symbols">•</font>')
    return result

doc = Document(WORD)
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
numbering = etree.fromstring(etree.tostring(doc.part.numbering_part.element))
numbers={}
for num in numbering.xpath('./w:num',namespaces=ns):
    nid=num.get('{'+ns['w']+'}numId'); aid=num.xpath('./w:abstractNumId/@w:val',namespaces=ns)[0]
    lv=numbering.xpath(f'./w:abstractNum[@w:abstractNumId="{aid}"]/w:lvl[@w:ilvl="0"]',namespaces=ns)[0]
    numbers[nid]=(lv.xpath('./w:numFmt/@w:val',namespaces=ns)[0],lv.xpath('./w:lvlText/@w:val',namespaces=ns)[0])
counters={}
extrahead={378,382,386,390,395,398,403,426,429,516,517,518,519,520,521,522,523,524,525,527,529,534,535,539,540}
majorbreak={5,11,38,80,155,187,233,296,356,376,450,501,539}
additions=json.loads((BASE/'adicoes_pdf.json').read_text()) if (BASE/'adicoes_pdf.json').exists() else []
if not any(item['page']==7 for item in additions):
    additions.append({'page':7,'clip':[77,3,350,578],'before':31,'label':'Organograma original'})
audit=json.loads((BASE/'auditoria_ilustracoes.json').read_text())['illustrations']
# These two illustrations can remain in their original text blocks by extending
# the crop into otherwise empty space. The other cut figures are restored whole.
for item in additions:
    if item['label']=='acidente_comunicacao_superior_rh': item['clip']=[32,59.5,390,150]
    if item['label']=='penalidades': item['clip'][1]=267.3
    if item['label']=='proibicao_rabiscar_danificar': item['clip'][1]=476.3
removed_fragment_xrefs={40,55,56,60,78}
illustrations=[]
figure_anchor={39:122,40:139,43:374,52:297,55:497,56:495,59:451,
               67:107,71:330,72:313,75:370,78:404,81:105,84:357,87:336}
for item in audit:
    if item['status']=='inteira' or item['xref'] in {63,129}: continue
    box=list(item['bbox'])
    if item['xref']==22: box[1]=448
    if item['xref']==43:
        # The original artwork includes a vector caption and a masked strip of
        # unrelated raster text above it. Preserve the complete visible artwork.
        box=[158,486,310,559.5]
    illustrations.append({'page':item['page'],'clip':box,'before':figure_anchor.get(item['xref'],item['before']),
                          'label':item['label'],'xref':item['xref'],'kind':'illustration',
                          'after_text':item['xref'] in {22,60},
                          'max_width':270 if item['xref']==84 else 180})
# The three pictograms on the original values page are vectors, not image files.
illustrations.extend([
    {'page':6,'clip':[88.575,53.033,163.438,127.896],'before':14,'label':'icone_missao','kind':'illustration','circle':True},
    {'page':6,'clip':[208.762,227.039,283.625,301.902],'before':16,'label':'icone_visao','kind':'illustration','circle':True},
    {'page':6,'clip':[169.113,395.331,243.977,470.194],'before':18,'label':'icone_valores','kind':'illustration','circle':True},
])
by_index={}
for item in additions: by_index.setdefault(item['before'],[]).append(item)
graphics_by_index={}
for item in illustrations: graphics_by_index.setdefault(item['before'],[]).append(item)
story=[]
source_records=[]

for i,p in enumerate(doc.paragraphs):
    text=p.text
    if text.strip() and i in majorbreak and story: story.append(PageBreak())
    for item in by_index.get(i,[]):
        story.append(SourceClip(item)); story.append(Spacer(1,8))
    for item in graphics_by_index.get(i,[]):
        figure=SourceClip(item); gap=Spacer(1,10)
        if item.get('after_text'):
            for previous in reversed(story):
                if isinstance(previous,PageBreak): break
                previous.keepWithNext=True
                if isinstance(previous,TrackedParagraph): break
        else:
            figure.keepWithNext=True; gap.keepWithNext=True
        story.extend([figure,gap])
    if not text.strip(): continue
    runs=[r for r in p.runs if r.text.strip()]
    is_heading=(bool(runs) and all(r.bold for r in runs)) or i in extrahead
    style=heading if is_heading else body
    if i==0: style=title
    if 378<=i<=437 and is_heading:style=subheading
    # A single very long heading is reflowed at a readable size, without changing text.
    if is_heading and len(text)>65:style=subheading
    if i in {516,517,518,519,520,521,522,523,524,525,527,534,535}:style=subheading
    if i>=543:style=signature
    # Original DOCX numbering is presentation data, separate from paragraph text.
    prefix=''
    ids=p._p.xpath('./w:pPr/w:numPr/w:numId/@w:val')
    if ids:
        nid=ids[0]; fmt,pattern=numbers[nid]
        if fmt=='bullet':prefix='<font name="Symbols">•</font> '
        else:
            counters[nid]=counters.get(nid,0)+1
            label=pattern.replace('%1',str(counters[nid]))
            prefix=escape(label)+' '
        style=liststyle
    parts=[]
    for r in p.runs:
        s=markup(r.text)
        if r.bold:s='<b>'+s+'</b>'
        if r.italic:s='<i>'+s+'</i>'
        if r.underline:s='<u width="0.45">'+s+'</u>'
        parts.append(s)
    content=''.join(parts) if ''.join(r.text for r in p.runs)==text else markup(text)
    story.append(TrackedParagraph(prefix+content,style,index=i))
    source_records.append({'index':i,'text':text})

for item in by_index.get(550,[]):story.append(SourceClip(item))

temporary = BASE/'corpo_diagramado.pdf'
SimpleDocTemplate(str(temporary),pagesize=(W,H),leftMargin=LEFT,rightMargin=RIGHT,topMargin=38,bottomMargin=44,title='Manual do Colaborador',author='').build(story,onFirstPage=decoration,onLaterPages=decoration)

source=fitz.open(PDF)
clip_source=fitz.open(PDF)
for item in audit:
    if item['xref'] in removed_fragment_xrefs:
        clip_source[item['page']-1].delete_image(item['xref'])
updated=fitz.open(temporary)
for item in placements:
    artwork_source=source if item.get('kind')=='illustration' else clip_source
    target_page=updated[item['output_page']-1]
    target_page.show_pdf_page(fitz.Rect(item['destination']),artwork_source,item['page']-1,clip=fitz.Rect(item['clip']))
    if item.get('circle'):
        # Clip precisely to the original icon's circle, excluding connecting
        # curves and adjacent old text while keeping its vector paths intact.
        r=fitz.Rect(item['destination']);cx=(r.x0+r.x1)/2;cy=H-(r.y0+r.y1)/2
        rad=min(r.width,r.height)/2;k=rad*0.5522847498307936
        path=(f'q {cx+rad} {cy} m {cx+rad} {cy+k} {cx+k} {cy+rad} {cx} {cy+rad} c '
              f'{cx-k} {cy+rad} {cx-rad} {cy+k} {cx-rad} {cy} c '
              f'{cx-rad} {cy-k} {cx-k} {cy-rad} {cx} {cy-rad} c '
              f'{cx+k} {cy-rad} {cx+rad} {cy-k} {cx+rad} {cy} c h W n\n')
        stream=target_page.get_contents()[-1]
        updated.update_stream(stream,path.encode()+updated.xref_stream(stream)+b'\nQ')
final=fitz.open()
final.insert_pdf(source,from_page=0,to_page=0)
final.insert_pdf(updated)
final.insert_pdf(source,from_page=27,to_page=27)
final.set_metadata({'title':'Manual do Colaborador','author':'','subject':'REH.MAN.01 | Ver.: 01 | Data: 26/09/2024'})
destination=OUT/'Manual do Colaborador - ilustracoes corrigidas.pdf'
final.save(destination,garbage=4,deflate=True)

# Exact comparison of the authored text, ignoring only layout whitespace and list glyphs.
def norm(text):return re.sub(r'\s+','',text).replace('\uf0d8','➢').replace('\uf0b7','•')
flat=norm(''.join(p.get_text(clip=fitz.Rect(36,30,W-26,H-42),sort=True) for p in final))
missing=[]
for record in source_records:
    if norm(record['text']) not in flat:missing.append(record['index'])
validation={'pdf_pages':len(final),'docx_nonempty_paragraphs':len(source_records),'missing_paragraphs':missing,'original_pdf_clips':sum(x.get('kind')!='illustration' for x in placements),'restored_graphics':sum(x.get('kind')=='illustration' for x in placements),'complete_original_illustrations':len(audit),'original_cover_and_back_cover':True,'sources_sha256':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in [PDF,WORD]},'clips':placements,'paragraph_pages':mapping}
(BASE/'validacao_ilustracoes.json').write_text(json.dumps(validation,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in validation.items() if k not in ['clips','paragraph_pages','sources_sha256']},ensure_ascii=False))
print(destination)
