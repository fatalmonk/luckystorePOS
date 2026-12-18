import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/FaqAccordion';
import { DELIVERY_POLICY as policy } from '../lib/deliveryData';
import type { Locale } from '../lib/i18n/config';

function deliveryFacts(locale: Locale) {
  const bn = locale === 'bn';
  const number = (value: number) => value.toLocaleString(bn ? 'bn-BD' : 'en-BD', { useGrouping: false });
  return {
    bn,
    radius: number(policy.radiusKm),
    threshold: `৳${number(policy.freeDeliveryThresholdBdt)}`,
    fee: `৳${number(policy.standardDeliveryFeeBdt)}`,
    year: number(policy.establishedYear),
    hours: bn ? policy.deliveryHours.displayBn : policy.deliveryHours.display,
  };
}

export function HomeDeliveryFaq({ locale }: { locale: Locale }) {
  const { bn, radius, threshold, fee, year, hours } = deliveryFacts(locale);
  const questions = bn ? [
    ['লাকি স্টোর কোথায় ডেলিভারি দেয়?', `চট্টগ্রামের চকবাজারে ৬৬৫ পার্সিভাল হিল রোড, এমদাদ পার্কের দোকান থেকে ${radius} কিমির মধ্যে লাকি স্টোর স্ট্যান্ডার্ড ডেলিভারি দেয়। ${policy.extendedDeliveryCopy.bn}`],
    ['ডেলিভারি চার্জ কত?', `স্ট্যান্ডার্ড ${radius} কিমি জোনে ${threshold} বা তার বেশি অর্ডারে ডেলিভারি ফ্রি। এর কমে ডেলিভারি চার্জ ${fee}।`],
    ['কখন ডেলিভারি পাওয়া যায়?', `লাকি স্টোর ${hours} পর্যন্ত ডেলিভারি দেয়।`],
    ['দাম দেওয়ার আগে কি পণ্য দেখে নিতে পারি?', 'হ্যাঁ। লাকি স্টোরের পণ্য হাতে পেয়ে দেখে নিন, তারপর নগদে বা বিকাশে দাম দিন।'],
    ['সর্বনিম্ন কত টাকার অর্ডার করতে হয়?', 'লাকি স্টোরে অর্ডারের কোনো ন্যূনতম মূল্য নেই। একটি পণ্যও অর্ডার করতে পারেন।'],
    ['লাকি স্টোর কবে প্রতিষ্ঠিত হয়?', `চট্টগ্রামের চকবাজারে ${year} সালে লাকি স্টোর প্রতিষ্ঠিত হয়।`],
  ] : [
    ['Where does Lucky Store deliver?', `Lucky Store’s standard delivery zone is within ${radius} km of its shop at ${policy.hubAddress}. ${policy.extendedDeliveryCopy.en}`],
    ['How much does delivery cost?', `Within the standard ${radius} km zone, delivery is free on orders of ${threshold} or more and costs ${fee} for smaller orders.`],
    ['What are Lucky Store’s delivery hours?', `Lucky Store delivers ${hours}.`],
    ['Can I check my groceries before paying?', 'Yes. Inspect your Lucky Store order at the door, then pay in cash or by bKash.'],
    ['Is there a minimum order amount?', 'Lucky Store has no minimum order amount. You can order a single item.'],
    ['When was Lucky Store established?', `Lucky Store was established in ${year} in ${policy.shortLocation}, Bangladesh.`],
  ];

  return (
    <section aria-labelledby="home-faq" className="text-warm-fg">
      <h2 id="home-faq" className="mb-3 text-xl font-black">
        {bn ? 'সাধারণ প্রশ্ন ও উত্তর' : 'Frequently asked questions'}
      </h2>
      <Accordion type="single" collapsible>
        {questions.map(([question, answer]) => (
          <AccordionItem key={question} value={question}>
            <AccordionTrigger>{question}</AccordionTrigger>
            <AccordionContent><p>{answer}</p></AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

export function DeliveryTable({ locale }: { locale: Locale }) {
  const { bn, radius, threshold, fee, hours } = deliveryFacts(locale);
  const rows = [
    [bn ? 'দোকানের অবস্থান' : 'Store location', bn ? 'চকবাজার, চট্টগ্রাম' : policy.shortLocation],
    [bn ? 'স্ট্যান্ডার্ড ডেলিভারি এলাকা' : 'Standard delivery area', bn ? `দোকান থেকে ${radius} কিমির মধ্যে` : `Within ${radius} km of the shop`],
    [bn ? 'বর্ধিত ডেলিভারি' : 'Extended delivery', policy.extendedDeliveryCopy[locale]],
    [bn ? 'ডেলিভারির সময়' : 'Delivery hours', hours],
    [bn ? 'অর্ডারের ন্যূনতম মূল্য' : 'Minimum order', bn ? 'নেই' : 'None'],
    [bn ? `${threshold} বা বেশি অর্ডারে` : `Orders of ${threshold} or more`, bn ? 'স্ট্যান্ডার্ড জোনে ফ্রি ডেলিভারি' : 'Free delivery in standard zone'],
    [bn ? `${threshold} এর কম অর্ডারে` : `Orders below ${threshold}`, bn ? `স্ট্যান্ডার্ড জোনে ডেলিভারি চার্জ ${fee}` : `${fee} delivery fee in standard zone`],
    [bn ? 'পেমেন্ট' : 'Payment methods', bn ? 'নগদ বা বিকাশ' : 'Cash or bKash'],
    [bn ? 'পণ্য পরীক্ষা' : 'Product inspection', bn ? 'দাম দেওয়ার আগে' : 'At the door before payment'],
  ];

  return (
    <table className="w-full table-fixed text-left text-sm sm:text-base">
      <caption className="pb-3 text-left text-xl font-black">
        {bn ? 'লাকি স্টোরের ডেলিভারি তথ্য' : 'Lucky Store delivery information'}
      </caption>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-b border-warm-border">
            <th scope="row" className="w-2/5 py-3 pr-3 font-bold">{label}</th>
            <td className="py-3">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
