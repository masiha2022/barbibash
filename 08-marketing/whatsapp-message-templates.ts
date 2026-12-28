/**
 * قالب‌های پیام واتساپ حرفه‌ای
 * پوشش پیشنهادات: 39, 73, 98
 */

export function orderConfirmationMessage(opts: {
  orderCode: string;
  items: { name: string; qty: number; variant?: string }[];
  total: number;
  customerName?: string;
}): string {
  const lines: string[] = [];
  lines.push(`سلام${opts.customerName ? ` ${opts.customerName}` : ''} 👋`);
  lines.push(`سفارش شما در باربی باش با کد رهگیری *${opts.orderCode}* ثبت شد.`);
  lines.push('');
  lines.push('📦 جزئیات سفارش:');
  opts.items.forEach((item, i) => {
    const v = item.variant ? ` (${item.variant})` : '';
    lines.push(`${i + 1}. ${item.name}${v} × ${item.qty}`);
  });
  lines.push('');
  lines.push(`💰 جمع کل: ${new Intl.NumberFormat('fa-IR').format(opts.total)} تومان`);
  lines.push('');
  lines.push('✓ ضمانت اصالت و پلمپ');
  lines.push('✓ ارسال با کد رهگیری');
  lines.push('');
  lines.push('به محض آماده‌سازی، کد رهگیری ارسال می‌شود.');
  lines.push('سوالی داشتید همینجا بپرسید 🙏');
  return lines.join('\n');
}

export function productInquiryMessage(productName: string): string {
  return [
    `سلام، در مورد محصول «${productName}» از باربی باش سؤال دارم.`,
    'آیا موجود هست؟ راهنمایی می‌کنید؟',
    '',
    '—',
    '✓ ضمانت اصالت و پلمپ کارخانه',
  ].join('\n');
}

export function advisorFollowUpMessage(bmi: number, goal: string): string {
  return [
    `سلام، مشاور هوشمند باربی باش رو استفاده کردم.`,
    `BMI من حدود ${bmi.toFixed(1)} و هدفم «${goal}» هست.`,
    'می‌تونید محصول مناسب پیشنهاد بدید؟',
  ].join('\n');
}

export function restockAlertMessage(productName: string): string {
  return [
    `سلام! محصول «${productName}» که درخواست موجودی داده بودید دوباره موجود شد.`,
    'برای ثبت سفارش سریع همین پیام رو جواب بدید.',
  ].join('\n');
}
