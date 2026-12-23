export const channels = ['whatsapp','poster','instagram','community'] as const;
export const referralPattern = /^ref_CC[A-F0-9]{10}$/;
export function referralSource(input:string) {
  const code='ref_'+input.trim().toUpperCase();
  return referralPattern.test(code) ? code : '';
}
export function campaignSource(channel:typeof channels[number],tag:string) {
  const suffix=tag.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
  return ('blr_'+channel+(suffix?'_'+suffix:'')).slice(0,32).replace(/_+$/,'');
}
export function firstSource(previous:string|null, incoming:string|null) {
  // A referral or campaign can replace ordinary browsing until the first lead is saved.
  if(previous && (referralPattern.test(previous) || previous.startsWith('blr_'))) return previous;
  if(previous && !(incoming && (referralPattern.test(incoming) || /^blr_[a-z0-9_]{1,28}$/.test(incoming)))) return previous;
  if(!incoming || !/^[a-zA-Z0-9_-]{1,32}$/.test(incoming)) return '';
  if(incoming.startsWith('ref_') && !referralPattern.test(incoming)) return '';
  return incoming;
}
export function shopLink(origin:string,id:string,source:string){
  const url=new URL('/customer/shop/'+encodeURIComponent(id),origin);
  url.searchParams.set('utm_source',source);
  return url.href;
}
export function draft(name:string,area:string,link:string,kannada:boolean,code:string) {
  const line=kannada ? 'ಬಾಬಾ ಬೆಡ್ಡಿಂಗ್‌ನಲ್ಲಿ '+name+' ('+area+') ಅಂಗಡಿಯ ಹಾಸಿಗೆಗಳನ್ನು ನೋಡಿ. ನಿಮ್ಮ ಅಳತೆಗೆ ತಕ್ಕ ಹಾಸಿಗೆಗೆ ದರ ಕೇಳಿ.'
    : 'Explore mattresses from '+name+' in '+area+' on BabaBedding. Request a quote for your custom size.';
  return [line,code ? (kannada?'ರೆಫರಲ್ ಕೋಡ್ · ':'Referral code · ')+code : '',link].filter(Boolean).join('\n');
}
export function bengaluruAreas(shops:{city:string;locality?:string;pincode:string}[]) {
  return Array.from(new Set(shops.filter(s=>/^(bengaluru|bangalore)( urban)?$/i.test(s.city?.trim()))
    .map(s=>s.locality?.trim() || s.pincode).filter(Boolean))).sort();
}

