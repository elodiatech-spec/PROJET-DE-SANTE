"""Rend le livret (spécification de gen.py) en .pptx, pour conversion en Google Slides.

    python3 rendu.py <sortie.pptx> [F1|F2|F3]
"""
import sys, os, copy
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from lxml import etree

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import gen
import offres

LOGO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'img', 'logo-complet.png')


def rgb(h):
    return RGBColor.from_string(h.lstrip('#').upper())


def style_run(run, e, size=None):
    f = run.font
    f.name = gen.FONT
    f.size = Pt(size or e.get('size', 14))
    f.bold = bool(e.get('bold'))
    f.color.rgb = rgb(e.get('color', gen.INK))


def puce(p, couleur):
    pPr = p._p.get_or_add_pPr()
    pPr.set('marL', str(Emu(Inches(0.25))))
    pPr.set('indent', str(-Emu(Inches(0.22))))
    for tag in ('a:buClr', 'a:buFont', 'a:buChar', 'a:buNone'):
        for x in pPr.findall(qn(tag)):
            pPr.remove(x)
    buClr = etree.SubElement(pPr, qn('a:buClr'))
    etree.SubElement(buClr, qn('a:srgbClr')).set('val', couleur.lstrip('#').upper())
    etree.SubElement(pPr, qn('a:buFont')).set('typeface', 'Arial')
    etree.SubElement(pPr, qn('a:buChar')).set('char', '•')


def remplir(tf, e, marges=(0.08, 0.04)):
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = Inches(marges[0])
    tf.margin_top = tf.margin_bottom = Inches(marges[1])
    lignes = e['text'].split('\n')
    al = {'CENTER': PP_ALIGN.CENTER, 'END': PP_ALIGN.RIGHT}.get(e.get('align'), PP_ALIGN.LEFT)
    for i, l in enumerate(lignes):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = al
        if e.get('space_below'):
            p.space_after = Pt(e['space_below'])
        r = p.add_run()
        r.text = l
        style_run(r, e)
        if e.get('bullets'):
            puce(p, gen.BLUE)
        if e.get('lien'):
            r.hyperlink.address = e['lien']


def bordure(cell, cote, couleur=None, epaisseur=0.75):
    tcPr = cell._tc.get_or_add_tcPr()
    tag = {'L': 'a:lnL', 'R': 'a:lnR', 'T': 'a:lnT', 'B': 'a:lnB'}[cote]
    for x in tcPr.findall(qn(tag)):
        tcPr.remove(x)
    ln = etree.SubElement(tcPr, qn(tag))
    if couleur:
        ln.set('w', str(int(Pt(epaisseur))))
        sf = etree.SubElement(ln, qn('a:solidFill'))
        etree.SubElement(sf, qn('a:srgbClr')).set('val', couleur.lstrip('#').upper())
    else:
        ln.set('w', '0')
        etree.SubElement(ln, qn('a:noFill'))


def tableau(slide, e):
    rows = e['rows']
    nr, nc = len(rows), len(rows[0])
    hl = 0.48
    gf = slide.shapes.add_table(nr, nc, Inches(e['x']), Inches(e['y']), Inches(e['w']), Inches(hl * nr))
    t = gf.table
    tblPr = t._tbl.tblPr
    for a in ('firstRow', 'bandRow', 'firstCol', 'lastRow', 'lastCol', 'bandCol'):
        tblPr.set(a, '0')
    for c, w in enumerate(e['col_widths']):
        t.columns[c].width = Inches(w)
    for r in range(nr):
        t.rows[r].height = Inches(hl)
        for c in range(nc):
            cell = t.cell(r, c)
            cell.fill.solid()
            cell.fill.fore_color.rgb = rgb(gen.BG)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = cell.margin_right = Inches(0.1)
            cell.margin_top = cell.margin_bottom = Inches(0.04)
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            run = p.add_run()
            run.text = rows[r][c]
            couleur = gen.INK
            if r == 0:
                couleur = gen.BLUE if c == 1 else gen.GREEN_D
            elif c > 0:
                couleur = gen.SOFT
            style_run(run, {'size': e['size'], 'bold': r == 0 or c == 0, 'color': couleur})
            for cote in 'LRT':
                bordure(cell, cote)
            bordure(cell, 'B', gen.INK if r == 0 else gen.LINE, 1.25 if r == 0 else 0.75)


def forme(slide, e):
    kind = {'round_rect': MSO_SHAPE.ROUNDED_RECTANGLE, 'ellipse': MSO_SHAPE.OVAL, 'rect': MSO_SHAPE.RECTANGLE}[e['type']]
    sh = slide.shapes.add_shape(kind, Inches(e['x']), Inches(e['y']), Inches(e['w']), Inches(e['h']))
    if e['type'] == 'round_rect':
        sh.adjustments[0] = min(0.5, 0.12 / max(0.1, min(e['w'], e['h'])))
    sh.fill.solid()
    sh.fill.fore_color.rgb = rgb(e['fill'])
    sh.line.fill.background()
    sh.shadow.inherit = False
    if e.get('text'):
        tf = sh.text_frame
        remplir(tf, e, (0.15, 0.06) if e['type'] != 'ellipse' else (0.0, 0.0))
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    return sh


def rendre(chemin, formule=None):
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(10), Inches(5.625)
    blank = prs.slide_layouts[6]
    pages = copy.deepcopy(gen.slides)
    imgs = list(gen.images)
    fonds = dict(gen.fonds)
    if formule:
        offres.adapter(pages, imgs, fonds, formule)
    liens = dict(gen.liens)
    for sp in pages:
        s = prs.slides.add_slide(blank)
        s.background.fill.solid()
        s.background.fill.fore_color.rgb = rgb(fonds[sp['id']])
        for e in sp['elements']:
            if e['id'] in liens:
                e['lien'] = liens[e['id']]
            if e['type'] == 'table':
                tableau(s, e)
            elif e['type'] == 'text':
                tb = s.shapes.add_textbox(Inches(e['x']), Inches(e['y']), Inches(e['w']), Inches(e['h']))
                remplir(tb.text_frame, e, (e['marge'], 0.02) if 'marge' in e else (0.08, 0.04))
            else:
                forme(s, e)
        base = sp['id'][:-3]
        for (sid, oid, url, x, y, w, h) in imgs:
            if sid == base:
                s.shapes.add_picture(LOGO, Inches(x), Inches(y), Inches(w), Inches(h))
    prs.save(chemin)


if __name__ == '__main__':
    rendre(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
