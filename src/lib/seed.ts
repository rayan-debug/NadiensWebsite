import 'server-only';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { db } from './db';
import { hasContent, saveSettings } from './content';
import { ingestBuffer, syncMediaVisibility } from './media';
import { log } from './log';
import { readingMinutes } from './format';

/*
 * First-run content. Everything here comes from Dr. Kabboura's International
 * Faculty CV and from her own lecture material (The Majora Code, Tissue-Specific
 * Intimate Medicine, The Intimate Ecosystem). Articles and Q&A are marked
 * is_sample = 1: they are drafts adapted from her lectures for layout review and
 * show a "pending review" note on the public site until she edits or replaces them.
 */

const SEED_DIR = path.join(process.cwd(), 'seed');

async function ingestSeed(rel: string, title: string, alt = '') {
  const src = path.join(SEED_DIR, rel);
  if (rel.endsWith('.svg')) {
    const png = await sharp(src, { density: 180 }).resize({ width: 2000, withoutEnlargement: true }).flatten({ background: '#FBF8F3' }).png().toBuffer();
    return ingestBuffer(png, path.basename(rel).replace(/\.svg$/, '.png'), { title, alt });
  }
  return ingestBuffer(await readFile(src), path.basename(rel), { title, alt });
}

/** Loads the starter content. Does nothing if a profile already exists. */
export async function importStarterContent(): Promise<{ imported: boolean; reason?: string }> {
  if (await hasContent()) return { imported: false, reason: 'Content already exists.' };
  try { await readdir(SEED_DIR); } catch { return { imported: false, reason: 'The seed folder is missing from this deployment.' }; }
  const conn = await db();

  log.info('seeding_started');

  /* ---------------------------------------------------------------- photos */
  const portrait = await ingestSeed('photos/portrait-white-coat.jpg', 'Portrait — white coat', 'Dr. Nadeen Kabboura in a white coat, arms folded');
  const hero = await ingestSeed('photos/clinic-consultation.jpg', 'Clinic — consultation room', 'Dr. Nadeen Kabboura in a consultation room, explaining a treatment plan');
  const congress1 = await ingestSeed('photos/congress-1.webp', 'Congress — Cosmetic Gynecology Conference', 'Dr. Nadeen Kabboura at the Cosmetic Gynecology Conference');
  const congress2 = await ingestSeed('photos/congress-2.webp', 'Congress — exhibition floor', 'Dr. Nadeen Kabboura with a colleague at a congress');
  const theatre: number[] = [];
  for (const [i, alt] of [
    [1, 'Dr. Nadeen Kabboura operating, in surgical cap and mask'],
    [2, 'Dr. Nadeen Kabboura focused on a procedure'],
    [3, 'Dr. Nadeen Kabboura in theatre, looking up from a procedure'],
    [4, 'Dr. Nadeen Kabboura in the operating room'],
  ] as const) {
    theatre.push((await ingestSeed(`photos/theatre-${i}.webp`, `Theatre ${i}`, alt)).id);
  }

  /* ---------------------------------------------------------------- lecture art */
  const art: Record<string, number> = {};
  for (const f of (await readdir(path.join(SEED_DIR, 'art'))).filter((f) => f.endsWith('.svg')).sort()) {
    const title = f.replace(/^\d+-/, '').replace('.svg', '').replace(/-/g, ' ');
    art[f.slice(0, 2)] = (await ingestSeed(`art/${f}`, `Illustration — ${title}`, `Illustration: ${title}`)).id;
  }

  /* ---------------------------------------------------------------- settings */
  const settings = {
    fullName: 'Nadeen Kabboura',
    honorific: 'Dr.',
    postNominals: 'MD',
    title: 'Obstetrics and Gynecology Specialist',
    specialty: 'Functional, regenerative and aesthetic gynecology',
    tagline: 'Educate before treating. Preserve before removing. Regenerate before replacing.',
    intro:
      'Obstetrics and gynecology specialist at Bright Clinics in Khobar, with department leadership experience and a clinical focus on functional, regenerative and aesthetic gynecology. She teaches physicians through congress lectures, hands-on workshops and case-based discussion.',
    bioHtml: [
      '<p>Dr. Nadeen Kabboura is an obstetrics and gynecology specialist at Bright Clinics in Khobar, Saudi Arabia, where her practice spans surgical, injectable, regenerative and energy-based care in functional and aesthetic gynecology. She has department leadership experience as Head of Obstetrics and Gynecology at Bright Clinics.</p>',
      '<p>She trained in Lebanon, earning her Bachelor of Medicine and General Surgery at Beirut Arab University and completing her residency in Obstetrics and Gynecology at Beirut Arab University and Hammoud Hospital University Medical Center, where she served as Administrative Chief during her fourth postgraduate year. She also holds a Diploma in Laparoscopic Surgery from the Lebanese University.</p>',
      '<p>Before joining Bright Clinics she practised at AlSalam Specialist Hospital and at Almoosa Specialist Hospital in Al Hasa, and as an attending physician in governmental hospitals in Hasbaya and Marjoyoun, Lebanon.</p>',
      '<p>Alongside clinical work she teaches physicians — through congress lectures, hands-on workshops and case-based discussions on patient selection, anatomy, procedural planning and complication management — and is licensed by the Saudi Commission for Health Specialties and the Dubai Health Authority.</p>',
    ].join(''),
    philosophy: [
      'I educate before I treat.',
      'I preserve before I remove.',
      'I regenerate before I replace.',
      'I restore confidence — not perfection.',
    ],
    philosophyQuote:
      'Intimate treatment must be tissue-specific, indication-driven and biologically rational — not product- or device-driven.',
    philosophySource: 'From the lecture “Tissue-Specific Intimate Medicine”',
    location: 'Khobar, Saudi Arabia',
    clinic: 'Bright Clinics',
    clinicUrl: '',
    email: 'nadeenkabboura@gmail.com',
    speakingEmail: 'nadeenkabboura@gmail.com',
    phone: '',
    socials: [
      { label: 'Instagram', handle: '@drnadeenkabbouraofficial', url: 'https://instagram.com/drnadeenkabbouraofficial' },
      { label: 'Snapchat', handle: 'Dr. Nadeen Kabboura', url: 'https://snapchat.com/t/YjYmNOnn' },
      { label: 'WhatsApp', handle: '+966 53 542 7630', url: 'https://wa.me/966535427630' },
    ],
    portraitMediaId: portrait.id,
    heroMediaId: hero.id,
    aboutMediaId: portrait.id,
    speakingMediaId: congress1.id,
    galleryMediaIds: [theatre[0], congress1.id, theatre[2], congress2.id],
    ogMediaId: hero.id,
    seoTitle: 'Dr. Nadeen Kabboura — Obstetrics & Gynecology, Functional and Regenerative Gynecology',
    seoDescription:
      'Lectures, articles and professional profile of Dr. Nadeen Kabboura, obstetrics and gynecology specialist in Khobar, Saudi Arabia, teaching functional, regenerative and aesthetic gynecology.',
    sampleBanner: true,
  };

  /* ---------------------------------------------------------------- profile (CV) */
  const itemSql = `INSERT INTO profile_items (section, title, organization, location, period, description, sort_order, highlight)
     VALUES (@section, @title, @organization, @location, @period, @description, @sort_order, @highlight)`;
  // A previous import that stopped part-way may have left some rows: skip those instead of failing.
  const existingItems = new Set((await conn.all<{ section: string; title: string; organization: string }>('SELECT section, title, organization FROM profile_items')).map((r) => `${r.section}|${r.title}|${r.organization}`));
  const items: Array<Partial<Record<string, string | number>> & { section: string; title: string }> = [
    { section: 'experience', title: 'Obstetrics and Gynecology Specialist', organization: 'Bright Clinics', location: 'Khobar, Saudi Arabia', period: 'Nov 2023 – Present', description: 'Functional and aesthetic gynecology practice, including surgical, injectable, regenerative and energy-based care. Department leadership experience as Head of Obstetrics and Gynecology at Bright Clinics.', highlight: 1 },
    { section: 'experience', title: 'Obstetrics and Gynecology Specialist', organization: 'AlSalam Specialist Hospital', location: 'Saudi Arabia', period: 'Oct 2022 – Oct 2023', description: 'Specialist obstetric and gynecologic care in a multidisciplinary hospital setting.' },
    { section: 'experience', title: 'OB-GYN Senior Specialist', organization: 'Almoosa Specialist Hospital', location: 'Al Hasa, Saudi Arabia', period: 'Oct 2020 – Oct 2022', description: 'Specialist hospital care and multidisciplinary patient management.' },
    { section: 'experience', title: 'OB-GYN Attending Physician', organization: 'Governmental Hospitals', location: 'Hasbaya and Marjoyoun, Lebanon', period: '2019 – Oct 2020', description: 'Independent obstetric and gynecologic care.' },

    { section: 'education', title: 'Residency in Obstetrics and Gynecology', organization: 'Beirut Arab University and Hammoud Hospital University Medical Center', location: 'Lebanon', period: 'Completed 2019', description: 'Served as Administrative Chief during PGY4.', highlight: 1 },
    { section: 'education', title: 'Diploma in Laparoscopic Surgery', organization: 'Lebanese University', location: 'Beirut, Lebanon', period: '2019', highlight: 1 },
    { section: 'education', title: 'Bachelor of Medicine and General Surgery', organization: 'Beirut Arab University', location: 'Lebanon', period: '2014', highlight: 1 },

    { section: 'certification', title: 'Certified VagilAngelo Provider', organization: 'Bright Clinics, Khobar', location: 'Certification training in Dubai', period: 'Dec 2024' },

    { section: 'license', title: 'Saudi Commission for Health Specialties', organization: 'SCFHS', highlight: 1 },
    { section: 'license', title: 'Dubai Health Authority', organization: 'DHA', highlight: 1 },

    { section: 'speaking', title: 'International Speaker', organization: 'IMAG', location: 'Tunisia', period: '27–28 Nov 2026', description: 'The Majora Code: Beyond Volume — labia majora hyaluronic acid augmentation, with a focus on safety and complication management.', highlight: 1 },
    { section: 'speaking', title: 'International Speaker', organization: 'CGC', location: 'Tbilisi, Georgia', period: 'Oct 2026', description: 'Presented on pigmentation and aging in the bikini area.', highlight: 1 },

    { section: 'training', title: 'Industry and brand collaborations', organization: 'Vitatech ME · Dermacity · Elite Skin Professional Esthetic · Advanced Medical · NADGLOW · RegenLab · AMC (Olidia Academy and Cellbooster)', period: '2026', description: 'Physician training.' },

    { section: 'focus', title: 'Surgical and functional care', description: 'Labiaplasty, vaginoplasty, clitoral hood reduction, perineoplasty, vulvar pain, vaginismus, pelvic-floor care and urinary incontinence.' },
    { section: 'focus', title: 'Injectables and regenerative care', description: 'Hyaluronic acid, biostimulatory approaches, PRP, polynucleotides, exosomes and NAD+ concepts.' },
    { section: 'focus', title: 'Energy-based treatments and intimate dermatology', description: 'Laser and radiofrequency, pigmentation assessment and skin-quality treatment planning.' },

    { section: 'language', title: 'Arabic', period: 'Fluent' },
    { section: 'language', title: 'English', period: 'Fluent' },
    { section: 'language', title: 'French', period: 'Good' },
  ];
  const order: Record<string, number> = {};
  for (const it of items) {
    order[it.section] = (order[it.section] ?? 0) + 1;
    if (existingItems.has(`${it.section}|${it.title}|${it.organization ?? ''}`)) continue;
    await conn.run(itemSql, { organization: '', location: '', period: '', description: '', highlight: 0, ...it, sort_order: order[it.section] });
  }

  /* ---------------------------------------------------------------- lectures */
  const majoraCover = await ingestSeed('lectures/majora-code/cover.png', 'The Majora Code — title slide', 'Title slide of The Majora Code');
  const majoraPdf = await ingestSeed('lectures/majora-code/The-Majora-Code.pdf', 'The Majora Code — slides (PDF)');
  const tsimCover = await ingestSeed('lectures/tissue-specific/cover.png', 'Tissue-Specific Intimate Medicine — title slide', 'Title slide of Tissue-Specific Intimate Medicine');
  const tsimPdf = await ingestSeed('lectures/tissue-specific/Tissue-Specific-Intimate-Medicine.pdf', 'Tissue-Specific Intimate Medicine — slides (PDF)');
  const tsimPptx = await ingestSeed('lectures/tissue-specific/Tissue-Specific-Intimate-Medicine.pptx', 'Tissue-Specific Intimate Medicine — PowerPoint');

  const lectureSql = (
    `INSERT INTO lectures (slug, title, subtitle, summary, description_html, event_name, event_date, event_date_label, location, topic, tags,
      audience, duration, slide_count, cover_media_id, pdf_media_id, pptx_media_id, deck_url, resources, featured, status, published_at, seo_description)
     VALUES (@slug, @title, @subtitle, @summary, @description_html, @event_name, @event_date, @event_date_label, @location, @topic, @tags,
      @audience, @duration, @slide_count, @cover_media_id, @pdf_media_id, @pptx_media_id, @deck_url, @resources, @featured, 'published', datetime('now'), @seo_description) ON CONFLICT (slug) DO NOTHING`
  );
  const lecture = { run: (p: Record<string, unknown>) => conn.run(lectureSql, p) };

  await lecture.run({
    slug: 'the-majora-code',
    title: 'The Majora Code',
    subtitle: 'Beyond Volume: The Science, Precision & Safety of Labia Majora Hyaluronic Acid Augmentation',
    summary: 'Are we restoring anatomy, or simply injecting volume? A fifteen-minute congress lecture on patient selection, product science, the procedural map and complication management in labia majora HA augmentation.',
    description_html: [
      '<p class="lead">A patient asks for “fuller labia majora.” That is a request — not a diagnosis. This lecture follows the clinical reasoning from that first conversation to the rescue decision.</p>',
      '<h2>What the lecture covers</h2>',
      '<ul><li><strong>The clinical dilemma</strong> — five possible meanings behind the same request.</li><li><strong>Anatomy before augmentation</strong> — the layers, and why contour changes with age, weight and hormones.</li><li><strong>Patient selection</strong> — who, why and when not.</li><li><strong>The science of HA</strong> — crosslink density, elasticity and choosing the right product.</li><li><strong>The procedural map</strong> — an eleven-step workflow, and precision at the stopping point.</li><li><strong>Complications</strong> — the first sixty seconds, the differential and the rescue decision.</li><li><strong>The evidence</strong> — what published studies do and do not show.</li></ul>',
      '<h2>Format</h2>',
      '<p>Sixteen slides, fifteen minutes, with live audience interaction: a poll, a decision tree and a case vote. The interactive version runs in the browser; a PDF of every slide is available for reference.</p>',
    ].join(''),
    event_name: 'IMAG',
    event_date: '2026-11-27',
    event_date_label: '27–28 November 2026',
    location: 'Tunisia',
    topic: 'Injectables',
    tags: 'Hyaluronic acid, Labia majora, Complication management, Aesthetic gynecology',
    audience: 'Physicians',
    duration: '15 minutes',
    slide_count: 16,
    cover_media_id: majoraCover.id,
    pdf_media_id: majoraPdf.id,
    pptx_media_id: null,
    deck_url: '/decks/majora-code/index.html',
    resources: JSON.stringify([]),
    featured: 1,
    seo_description: 'The Majora Code — Dr. Nadeen Kabboura’s congress lecture on the science, precision and safety of labia majora hyaluronic acid augmentation.',
  });

  await lecture.run({
    slug: 'tissue-specific-intimate-medicine',
    title: 'Tissue-Specific Intimate Medicine',
    subtitle: 'Contemporary functional, aesthetic and regenerative gynaecology',
    summary: 'One message, defended across fourteen slides: intimate treatment must be tissue-specific, indication-driven and biologically rational — not product- or device-driven.',
    description_html: [
      '<p class="lead">Keratinised skin and vestibular mucosa sit centimetres apart and behave like different organs. This lecture builds a treatment logic from that single anatomical fact.</p>',
      '<h2>What the lecture covers</h2>',
      '<ul><li>The spectrum of normal variation, and Hart’s line as the key landmark.</li><li>Cutaneous versus mucosal tissue biology.</li><li>The inflammation–pigment cycle.</li><li>Choosing energy by the depth you intend to reach.</li><li>A therapeutic pyramid built from the foundation upward.</li><li>A framework for sequencing combination treatment.</li></ul>',
      '<h2>Format</h2>',
      '<p>A ten- to fifteen-minute conference lecture for a physician audience. Available as an interactive browser deck, an editable PowerPoint and a PDF, with a full bibliography.</p>',
    ].join(''),
    event_name: '',
    event_date: '',
    event_date_label: '',
    location: '',
    topic: 'Regenerative medicine',
    tags: 'Pigmentation, Energy-based devices, Regenerative medicine, Intimate dermatology',
    audience: 'Physicians',
    duration: '10–15 minutes',
    slide_count: 14,
    cover_media_id: tsimCover.id,
    pdf_media_id: tsimPdf.id,
    pptx_media_id: tsimPptx.id,
    deck_url: '/decks/tissue-specific/index.html',
    resources: JSON.stringify([{ label: 'Full bibliography', url: '/decks/tissue-specific/references.html' }]),
    featured: 1,
    seo_description: 'Tissue-Specific Intimate Medicine — a lecture by Dr. Nadeen Kabboura on indication-driven, biologically rational intimate treatment.',
  });

  await lecture.run({
    slug: 'the-intimate-ecosystem',
    title: 'The Intimate Ecosystem',
    subtitle: 'From Normal Anatomy to Regenerative Aesthetics',
    summary: 'An international masterclass in twelve chapters — from redefining normal, through clinical assessment and the treatment pyramid, to regenerative injectables, energy-based medicine and the future of the field.',
    description_html: [
      '<p class="lead">Skin, fat, muscle, ligament, hormones, microbiome, nerves and psychology: a living, interconnected system — not a surface.</p>',
      '<h2>The twelve chapters</h2>',
      '<ol><li>The Mindset</li><li>Normal Anatomy</li><li>Why Patients Come</li><li>Clinical Assessment</li><li>The Treatment Pyramid</li><li>Home Care</li><li>Topicals</li><li>Regenerative Injectables</li><li>The Injectable Protocol</li><li>Energy-Based Medicine</li><li>Combination Therapy</li><li>The Future</li></ol>',
      '<h2>Format</h2>',
      '<p>A scroll-driven web masterclass with illustrated plates and short clinical films. Best opened on a laptop or large screen.</p>',
    ].join(''),
    event_name: 'International Masterclass · Regenerative Intimate Medicine',
    event_date: '',
    event_date_label: '',
    location: '',
    topic: 'Regenerative medicine',
    tags: 'Masterclass, Normal anatomy, Regenerative medicine, Pigmentation',
    audience: 'Physicians',
    duration: 'Masterclass',
    slide_count: null,
    cover_media_id: art['10'] ?? null,
    pdf_media_id: null,
    pptx_media_id: null,
    deck_url: 'https://rayan-debug.github.io/The-Intimate-Ecosystem/',
    resources: JSON.stringify([{ label: 'Illustration plates', url: 'https://rayan-debug.github.io/The-Intimate-Ecosystem/art/' }]),
    featured: 0,
    seo_description: 'The Intimate Ecosystem — an international masterclass by Dr. Nadeen Kabboura, from normal anatomy to regenerative aesthetics.',
  });

  /* ---------------------------------------------------------------- research (conference participation, from the CV) */
  const research = { run: (...a: unknown[]) => conn.run(`INSERT INTO research (kind, title, venue, authors, date_label, sort_date, abstract, status)
    SELECT ?, ?, ?, ?, ?, ?, ?, 'published' WHERE NOT EXISTS (SELECT 1 FROM research WHERE title = ?)`, [...a, a[1]]) };
  await research.run('conference', 'The Majora Code: Beyond Volume', 'IMAG — Tunisia', 'Nadeen Kabboura', '27–28 Nov 2026', '2026-11-27', 'Invited international lecture on labia majora hyaluronic acid augmentation, with a focus on safety and complication management.');
  await research.run('conference', 'Pigmentation and aging in the bikini area', 'CGC — Tbilisi, Georgia', 'Nadeen Kabboura', 'Oct 2026', '2026-10-01', 'Invited international presentation.');

  /* ---------------------------------------------------------------- sample articles (from her lecture material) */
  const articleSql = (
    `INSERT INTO articles (slug, title, subtitle, excerpt, body_html, cover_media_id, cover_caption, author, category, tags, featured, status, is_sample, reading_minutes, published_at, seo_description)
     VALUES (@slug, @title, @subtitle, @excerpt, @body_html, @cover_media_id, @cover_caption, 'Dr. Nadeen Kabboura', @category, @tags, @featured, 'published', 1, @reading_minutes, @published_at, @excerpt) ON CONFLICT (slug) DO NOTHING`
  );
  const articles = [
    {
      slug: 'there-is-no-perfect-vulva',
      title: 'There is no perfect vulva',
      subtitle: 'Why “normal” is a spectrum — and why that changes every consultation',
      excerpt: 'No ideal colour, no ideal shape, no ideal texture. Morphometric ranges are wide and asymmetry is physiologic. Starting from that fact changes what we offer, and what we decline.',
      category: 'Normal anatomy',
      tags: 'Normal variation, Patient education, Consultation',
      featured: 1,
      cover: art['01'],
      cover_caption: 'The spectrum of normal — natural variation in length, colour and symmetry.',
      published_at: '2026-11-20 09:00:00',
      body_html: [
        '<p class="lead">No ideal colour. No ideal shape. No ideal texture. Before any conversation about treatment, there is a conversation about what normal actually looks like.</p>',
        '<h2>Normal is a spectrum</h2>',
        '<p>Published morphometric ranges for the external genitalia are wide, and asymmetry is physiologic. There is no evidence-based cut-off for “abnormal.” Yet many women arrive convinced that something about their anatomy is wrong.</p>',
        '<p>Much of that belief has been shaped quietly — by pornography, by filtered images and by trends — rather than by anatomy. Part of the clinician’s role is to correct the reference point before discussing any intervention.</p>',
        '<blockquote><p>Patients present with a feeling, not a diagnosis.</p></blockquote>',
        '<h2>Three pillars</h2>',
        '<p>When a concern is real, it usually belongs to one of three pillars:</p>',
        '<ul><li><strong>Structure</strong> — architecture, support and volume.</li><li><strong>Function</strong> — comfort, lubrication, continence and sensation.</li><li><strong>Appearance</strong> — colour, symmetry, texture and self-image.</li></ul>',
        '<p>Naming the pillar keeps the plan honest. A functional complaint deserves a functional answer; an appearance concern deserves careful counselling about what is, and is not, outside the normal range.</p>',
        '<h2>Function and psychology are inseparable</h2>',
        '<p>Body image, intimacy and self-worth are clinical variables, and they belong in the notes. Treat function and psychology together — or you treat neither.</p>',
        '<h2>The philosophy behind it</h2>',
        '<p>Educate before treating. Preserve before removing. Regenerate before replacing. And restore confidence — not perfection.</p>',
      ].join(''),
    },
    {
      slug: 'pigmentation-treat-the-driver',
      title: 'Darkening in the bikini area: treat the driver, not just the pigment',
      subtitle: 'Friction, barrier disruption and the inflammation–pigment cycle',
      excerpt: 'Thin barrier plus active melanocytes equals tissue primed for hyperpigmentation. Most darkening is benign — but it keeps returning unless the cause is addressed.',
      category: 'Pigmentation',
      tags: 'Pigmentation, Skin barrier, Intimate skincare',
      featured: 1,
      cover: art['06'],
      cover_caption: 'Home care: barrier repair and friction control come first.',
      published_at: '2026-11-12 09:00:00',
      body_html: [
        '<p class="lead">Pigmentation is one of the most common reasons women ask about intimate treatment — and one of the most frequently mistreated.</p>',
        '<h2>Why this area darkens</h2>',
        '<p>The mons and labia majora are keratinised, hair-bearing skin; the labia minora and vestibule are thin mucosa. Melanocytes in this region are more active than elsewhere. A thin barrier combined with active melanocytes produces tissue that is primed for hyperpigmentation.</p>',
        '<h2>The inflammation–pigment cycle</h2>',
        '<p>Friction disrupts the barrier. A disrupted barrier becomes inflamed. Inflammation activates melanocytes, and the result is post-inflammatory hyperpigmentation. Each turn of the cycle deepens the one before it — and more aggressive treatment can restart it.</p>',
        '<blockquote><p>Break the loop anywhere, and the pigment stops being replenished.</p></blockquote>',
        '<h2>Foundations before actives</h2>',
        '<ul><li><strong>Barrier repair</strong> — ceramides and bland emollients restore the barrier and reduce water loss.</li><li><strong>Friction control</strong> — breathable fabrics; friction alone can drive darkening.</li><li><strong>Cleansing</strong> — pH-balanced and fragrance-free, with no douching and a considered approach to hair removal.</li></ul>',
        '<h2>Common mistakes</h2>',
        '<p>Facial actives applied to mucosa, unregulated whitening creams and over-cleansing all make things worse. Mucosa is not the face: high-strength retinoids and strong acids do not belong there.</p>',
        '<h2>When to look further</h2>',
        '<p>Most darkening is benign — physiologic pigment, post-inflammatory hyperpigmentation or acanthosis nigricans. But a lesion that is fixed, ulcerated, indurated or changing needs a biopsy or referral. Standard skin-cancer rules such as ABCDE are unreliable on mucosa.</p>',
        '<p>Realistic expectations matter too: the fewest possible steps, and timelines measured in months rather than weeks.</p>',
      ].join(''),
    },
    {
      slug: 'structure-before-surface',
      title: 'Structure before surface',
      subtitle: 'A treatment pyramid — and why surgery is the apex, not the default',
      excerpt: 'Not random treatments, but a framework: lifestyle, home care, topicals, injectables, energy and, only then, surgery. Escalate slowly, and sequence rather than stack.',
      category: 'Clinical frameworks',
      tags: 'Treatment planning, Regenerative medicine, Combination therapy',
      featured: 0,
      cover: art['05'],
      cover_caption: 'The treatment pyramid, from foundation to apex.',
      published_at: '2026-11-05 09:00:00',
      body_html: [
        '<p class="lead">Intimate treatment should be tissue-specific, indication-driven and biologically rational — not product- or device-driven. A pyramid makes that principle practical.</p>',
        '<h2>The tiers</h2>',
        '<ol><li>Lifestyle</li><li>Home care</li><li>Topicals</li><li>Injectables</li><li>Energy-based treatment</li><li>Surgery</li></ol>',
        '<p>Move up only when a gentler tier has been exhausted or is inappropriate. Preserve before removing: surgery is the apex, not the default.</p>',
        '<h2>Repair versus regeneration</h2>',
        '<p>Repair restores form. Regeneration restores biology. Regenerative approaches aim to reactivate the tissue’s own biology and return it toward homeostasis — the basis of every tool higher up the pyramid.</p>',
        '<h2>Sequence, don’t stack</h2>',
        '<p>When treatments are combined, order matters: prime, then stimulate, then hydrate. Energy comes first; biologics go into primed tissue.</p>',
        '<h2>Reading the whole picture</h2>',
        '<p>Volume loss, pigment, laxity and dryness are assessed together, as one picture — then addressed in sequence: restore the barrier, rebuild structure, regenerate quality, refine pigment, and maintain.</p>',
        '<p>Choose the device by the tissue you intend to reach, not the other way round.</p>',
      ].join(''),
    },
  ];
  for (const a of articles) {
    await conn.run(articleSql, { ...a, cover_media_id: a.cover ?? null, reading_minutes: readingMinutes(a.body_html) });
  }

  /* ---------------------------------------------------------------- sample Q&A (from her lecture material) */
  const questionSql = `INSERT INTO questions (slug, question, answer_html, category, tags, related_article_ids, featured, status, is_sample, sort_order, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'published', 1, ?, datetime('now')) ON CONFLICT (slug) DO NOTHING`;
  const ids: Record<string, number> = {};
  for (const r of await conn.all<{ id: number; slug: string }>('SELECT id, slug FROM articles')) ids[r.slug] = r.id;
  const artId = (slug: string) => ids[slug];
  const qa: [string, string, string, string, string, number[], number][] = [
    ['is-asymmetry-normal', 'Is it normal for the labia to be asymmetric?', '<p>Yes. Published ranges for labial size and shape are wide, and asymmetry is physiologic. There is no evidence-based cut-off for what counts as “abnormal.”</p><p>If something causes physical discomfort, or has changed recently, it is worth discussing with your gynecologist. Appearance alone is rarely a medical problem.</p>', 'Normal anatomy', 'Normal variation', [artId('there-is-no-perfect-vulva')], 1],
    ['why-does-the-intimate-area-darken', 'Why does the intimate area become darker?', '<p>The skin here has a thin barrier and more active pigment cells than most areas of the body. Friction, irritation and inflammation — from tight clothing, hair removal or harsh products — can trigger darkening known as post-inflammatory hyperpigmentation.</p><p>Hormonal and metabolic factors, such as insulin resistance, can contribute too. Treating the cause matters as much as treating the colour.</p>', 'Pigmentation', 'Pigmentation, Skin barrier', [artId('pigmentation-treat-the-driver')], 1],
    ['facial-skincare-on-intimate-skin', 'Can I use my facial skincare products on intimate skin?', '<p>Not without advice. Strong retinoids and acids that suit facial skin can irritate the thin mucosa of the intimate area, and irritation itself can cause darkening.</p><p>Gentle, fragrance-free, pH-balanced products are the safer foundation. Ask your doctor before using any active product in this area.</p>', 'Intimate skincare', 'Skincare, Pigmentation', [artId('pigmentation-treat-the-driver')], 0],
    ['douching-and-intimate-washes', 'Should I douche or use special intimate washes?', '<p>No douching. Healthy vaginal flora — mainly lactobacilli — keeps the vaginal pH acidic, roughly between 3.8 and 4.5, and the vagina is self-regulating.</p><p>Alkaline soaps and over-cleansing disturb that balance. Rinse the external skin with water or a mild, fragrance-free cleanser.</p>', 'Intimate skincare', 'Microbiome, Hygiene', [], 0],
    ['regenerative-versus-filler', 'What is the difference between regenerative treatment and filler?', '<p>Fillers such as hyaluronic acid add volume or hydration where they are placed. Regenerative treatments — for example platelet-rich plasma or polynucleotides — aim to stimulate the tissue’s own repair processes and improve tissue quality over time.</p><p>Which approach, if any, is appropriate depends on the specific concern and an in-person assessment.</p>', 'Regenerative medicine', 'PRP, Hyaluronic acid', [artId('structure-before-surface')], 1],
    ['is-labia-majora-filler-safe', 'Is labia majora filler safe?', '<p>Like any injectable procedure, it carries risks — from bruising and swelling to rare but serious vascular complications. Safety depends on careful patient selection, detailed anatomical knowledge, appropriate product choice, conservative technique and a clinician prepared to recognise and manage complications immediately.</p><p>A consultation should begin with what you are hoping to change, and whether augmentation is the right answer at all.</p>', 'Procedures', 'Hyaluronic acid, Safety', [], 0],
  ];
  for (const [i, [slug, q, a, cat, tags, rel, feat]] of qa.entries()) await conn.run(questionSql, [slug, q, a, cat, tags, JSON.stringify(rel), feat, i + 1]);

  // Settings last: their presence marks the import as complete.
  await saveSettings(settings);
  await syncMediaVisibility();
  log.info('seeding_finished');
  return { imported: true };
}

/**
 * Loads the starter content automatically the first time the site is visited
 * with an empty database. Only one server instance runs it at a time (a lock
 * row in settings, which expires after 10 minutes in case an instance dies).
 */
export async function autoImportIfEmpty(): Promise<void> {
  if (await hasContent()) return;
  const conn = await db();
  const now = Date.now();
  const got = await conn.one(
    `INSERT INTO settings (key, value) VALUES ('importLock', ?) ON CONFLICT (key)
     DO UPDATE SET value = excluded.value WHERE settings.value::bigint < ? RETURNING key`,
    [String(now), now - 10 * 60_000],
  );
  if (!got) return; // another instance is importing
  try {
    const r = await importStarterContent();
    log.info('auto_import', { imported: r.imported, reason: r.reason });
  } catch (e) {
    log.error('auto_import_failed', { error: String(e), stack: (e as Error).stack });
  } finally {
    await conn.run("DELETE FROM settings WHERE key = 'importLock'").catch(() => {});
  }
}
