// 人民币分 / 万分比。费用逐件四舍五入，建议价向上找可保住原结余的最低分位。
export function cents(text, { signed = false, max = 9_999_999_999n } = {}) {
  const value = text.trim().replace(/^\+(?=\d)/, '');
  if(value.length > 20 || !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value)) return null;
  const [units,fraction=''] = value.replace(/^-/,'').replaceAll(',','').split('.');
  const n=(BigInt(units)*100n+BigInt(fraction.padEnd(2,'0')))*(value.startsWith('-')?-1n:1n);
  return (n<0n&&!signed)||n>max||n< -max ? null : n;
}
export function decimal(n) {
  const abs = n<0n?-n:n;
  return (n<0n?'-':'') + (abs/100n).toString()+'.'+(abs%100n).toString().padStart(2,'0');
}
export function amount(n) {
  return decimal(n).replace(/\B(?=(?:\d{3})+\.)/g,',');
}
export const fee = (price, rate) => (price * rate + 5000n) / 10000n;
export function quote(price,cost,change,qty,oldRate,rate){
  if(price<=0n||cost<0n||cost+change<0n||qty<1n||oldRate<0n||rate<0n||rate>=10000n||oldRate>=10000n) throw Error('请检查成本及费率范围');
  const original = price-fee(price,oldRate)-cost;
  const net=p=>p-fee(p,rate)-cost-change;
  let low=price, high=price;
  while(net(high)<original) high*=2n;
  while(low<high) {
    const mid=(low+high)/2n;
    if(net(mid)<original) low=mid+1n;
    else high=mid;
  }
  return { original, current:net(price), impact:(net(price)-original)*qty, price:low, kept:net(low), qty,
    oldPrice:price, newCost:cost+change, fees:fee(low,rate), previous:low>price?net(low-1n):null };
}
