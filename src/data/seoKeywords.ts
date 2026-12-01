const psychologyKeywords = {
  es: [
    'Psic. Cindy Alvarado Mondragón CDMX',
    'psicóloga en San Ángel CDMX',
    'psicóloga en Colonia del Valle CDMX',
    'psicóloga para adolescentes y adultos CDMX',
    'evaluación psicológica en San Ángel CDMX',
    'evaluación neuropsicológica CDMX',
    'evaluación neuropsicológica para adolescentes CDMX',
    'evaluación neuropsicológica para adultos CDMX',
    'psicoterapia para adolescentes CDMX',
    'psicoterapia para adultos en San Ángel CDMX',
    'terapia cognitivo-conductual TCC en San Ángel CDMX',
    'terapia de aceptación y compromiso ACT CDMX',
    'acompañamiento psicológico para personas neurodivergentes CDMX',
    'acompañamiento psicológico TDAH en adultos CDMX',
    'acompañamiento psicológico autismo en adultos CDMX',
    'regulación emocional y psicoterapia CDMX',
    'evaluación de funciones ejecutivas CDMX',
    'psicología y neurodiversidad CDMX',
  ],
  en: [
    'Cindy Alvarado Mondragón psychologist Mexico City',
    'psychologist in San Ángel Mexico City',
    'psychologist in Colonia del Valle Mexico City',
    'psychologist for adolescents and adults Mexico City',
    'psychological assessment in San Ángel Mexico City',
    'neuropsychological assessment Mexico City',
    'neuropsychological assessment for adolescents Mexico City',
    'neuropsychological assessment for adults Mexico City',
    'psychotherapy for adolescents Mexico City',
    'psychotherapy for adults in San Ángel Mexico City',
    'cognitive behavioral therapy CBT in San Ángel Mexico City',
    'acceptance and commitment therapy ACT Mexico City',
    'psychological support for neurodivergent people Mexico City',
    'psychological support for adults with ADHD Mexico City',
    'psychological support for autistic adults Mexico City',
    'emotional regulation and psychotherapy Mexico City',
    'executive function assessment Mexico City',
    'psychology and neurodiversity Mexico City',
  ],
};

const peersKeywords = {
  es: [
    'programa PEERS CDMX',
    'curso PEERS en San Ángel CDMX',
    'PEERS para adultos jóvenes México',
    'habilidades sociales para adultos jóvenes CDMX',
    'taller de habilidades sociales en San Ángel CDMX',
    'grupo de habilidades sociales de 18 a 35 años CDMX',
    'entrenamiento en habilidades sociales CDMX',
    'habilidades sociales para personas neurodivergentes CDMX',
    'comunicación asertiva para adultos jóvenes CDMX',
    'habilidades de conversación y amistad para adultos jóvenes',
    'relaciones interpersonales para adultos jóvenes CDMX',
  ],
  en: [
    'PEERS program Mexico City',
    'PEERS course in San Ángel Mexico City',
    'PEERS for young adults Mexico',
    'social skills for young adults Mexico City',
    'social skills workshop in San Ángel Mexico City',
    'social skills group ages 18 to 35 Mexico City',
    'social skills training Mexico City',
    'social skills for neurodivergent people Mexico City',
    'assertive communication for young adults Mexico City',
    'conversation and friendship skills for young adults',
    'interpersonal relationships for young adults Mexico City',
  ],
};

export function keywordsForPage(base: string[], pathname: string): string[] {
  const locale = pathname.startsWith('/en/') ? 'en' : 'es';
  if (
    pathname === '/programas/habilidades-sociales/' ||
    pathname === '/en/programs/social-skills/'
  ) {
    return [
      locale === 'en'
        ? 'Neuro Diversa San Ángel Mexico City'
        : 'Neuro Diversa San Ángel CDMX',
      ...peersKeywords[locale],
    ];
  }
  if (['/', '/en/', '/blog/', '/en/blog/'].includes(pathname)) {
    return [...new Set([
      ...base,
      ...psychologyKeywords[locale],
      ...peersKeywords[locale],
    ])];
  }
  return base;
}
