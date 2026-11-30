import photos from "../content/blog-images.json";

export function articleCover(topic: string, english = false) {
  const key = /sueño|sleep|sueno/i.test(topic) ? "sleep"
    : /tdah|adhd|attention|atención/i.test(topic) ? "attention"
    : /ansiedad|anxiety/i.test(topic) ? "anxiety"
    : /primera|first/i.test(topic) ? "first-visit"
    : /síntomas|sintomas|cognitive|neurological-diseases/i.test(topic) ? "cognition"
    : /diferencias|vs-|enfoque|approach/i.test(topic) ? "approaches"
    : /neuropsiquiatr|neuropsychiatr/i.test(topic) ? "neuropsychiatry"
    : "assessment";
  const photo = photos[key];
  return { src: photo.src, alt: english ? photo.alt.en : photo.alt.es };
}
