import { demoText, homeFacts } from './homeFacts';

// Keep static markup and JSON-LD in sync as public settings arrive or change.
export function updateHomeFacts(...args: Parameters<typeof homeFacts>) {
  const { faqs, offers, demoDescription } = homeFacts(...args);
  const guide = document.querySelector<HTMLElement>('[data-demo-template]');
  if (guide?.dataset.demoTemplate) guide.textContent = demoText(guide.dataset.demoTemplate, args[1]?.preview);
  document.querySelectorAll('#faq .faq-answer p').forEach((node, i) => {
    if (faqs[i] && node.textContent !== faqs[i].answer) node.textContent = faqs[i].answer;
  });

  const script = document.querySelector('script[type="application/ld+json"]');
  if (!script?.textContent) return;
  const data = JSON.parse(script.textContent);
  for (const node of data['@graph']) {
    if (node['@type'] === 'SoftwareApplication') node.offers = offers;
    if (node['@type'] === 'OfferCatalog') node.itemListElement = offers;
    if (node['@type'] === 'WebApplication' && node['@id']?.endsWith('#web-demo')) {
      node.description = demoDescription;
    }
    if (node['@type'] === 'FAQPage') {
      node.mainEntity.forEach((item: { acceptedAnswer: { text: string } }, i: number) => {
        item.acceptedAnswer.text = faqs[i].answer;
      });
    }
  }
  script.textContent = JSON.stringify(data).replaceAll('<', '\\u003c');
}
