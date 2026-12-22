import { demoText, homeFacts } from './homeFacts';

// Native FAQ and guide markup need no hydration. Only update them when the
// offer ends, checkout rejects it, or a failed SSR config request recovers.
export function updateHomeFacts(...args: Parameters<typeof homeFacts>) {
  const { faqs, offers } = homeFacts(...args);
  const guide = document.querySelector<HTMLElement>('[data-demo-template]');
  if (guide?.dataset.demoTemplate) guide.textContent = demoText(guide.dataset.demoTemplate, args[1]);
  document.querySelectorAll('#faq .faq-answer p').forEach((node, i) => {
    if (faqs[i] && node.textContent !== faqs[i].answer) node.textContent = faqs[i].answer;
  });

  const script = document.querySelector('script[type="application/ld+json"]');
  if (!script?.textContent) return;
  const data = JSON.parse(script.textContent);
  for (const node of data['@graph']) {
    if (node['@type'] === 'SoftwareApplication') node.offers = offers;
    if (node['@type'] === 'FAQPage') {
      node.mainEntity.forEach((item: { acceptedAnswer: { text: string } }, i: number) => {
        item.acceptedAnswer.text = faqs[i].answer;
      });
    }
  }
  script.textContent = JSON.stringify(data).replaceAll('<', '\\u003c');
}
