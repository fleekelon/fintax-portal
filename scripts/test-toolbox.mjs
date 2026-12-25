import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { cents, decimal, amount, quote } from '../src/toolbox/money.mjs';
import { exportRebateCancelImpact, euLowValueParcel } from '../src/vendor/fintax/lib/calc.js';

for (const n of [0n, 1n, -2n, 500n, 9999999999n, -4321098n]) {
  assert.equal(cents(decimal(n), {signed:true}), n);
  assert.equal(cents(amount(n), {signed:true}), n);
}
for (const bad of ['1e5', '1,00.00', '1.201', '', 'NaN', '+-1', '-2', '100000000.00']) assert.equal(cents(bad), null);
assert.equal(cents('12.34', {max:1233n}), null);
assert.throws(() => quote(200n,100n,0n,1n,50n,10000n));
assert.throws(() => quote(200n,100n,-101n,1n,50n,50n));
const demo = [
  [3900n,2480n,200n,600n], [2680n,1760n,285n,320n],
  [8600n,6850n,-200n,180n], [4990n,3300n,260n,400n],
].map(args=>quote(...args,1000n,1200n));
assert.deepEqual(demo.map(x=>x.price),[4216n,3065n,8600n,5399n]);
assert.equal(demo.reduce((t,x)=>t+x.impact,0n),-414240n);

// Independent integer reference. Each extra cent of revenue adds zero or one cent net.
for (let i=1; i<=10000; ++i) {
  const price=1+i*619%90000, cost=i*331%60000, change=Math.max(-cost,i*91%4000-2000);
  const qty=1+i%170, from=i*31%10000, to=i*997%10000;
  const q=quote(...[price,cost,change,qty,from,to].map(BigInt));
  const net=(p,r,c)=>p-Math.round(p*r/10000)-c;
  const old=net(price,from,cost), now=p=>net(p,to,cost+change);
  const suggested=Number(q.price);
  assert.equal(q.impact,BigInt((now(price)-old)*qty));
  assert.equal(q.kept,BigInt(now(suggested)));
  assert.ok(suggested>=price && now(suggested)>=old && (suggested===price||now(suggested-1)<old));
}
console.log('PASS pricing / 10,000 cases, 4 demo SKUs, numeric validation');
const rebate=(exportDate,policySimulation=false)=>exportRebateCancelImpact({
  purchaseGrossCny:113000, exportFobCny:135600, vatRate:.13, productCategory:'nev_67',
  exportDate, policySimulation, cancelAppliesDeemedDomesticVat:true,
});
assert.equal(rebate('').status,'pending_confirmation');
assert.equal(rebate('').profitDelta,null);
assert.equal(rebate('',true).profitDelta,-4000);
assert.equal(rebate('2027-03-31').profitDelta,0);
assert.equal(rebate('2027-04-01').requiredFobToKeepProfit,139600);
const parcel=sellingPriceEur=>euLowValueParcel({
  sellingPriceEur,purchaseCostEur:18,directShippingEur:6,vatRate:.19,commissionRate:.15,
  commissionOnVatInclusive:true,hsLineCount:1,returnRate:0,otherVariableCostEur:0,
  targetMarginRate:.15,euWarehouseTotalLogisticsEur:8,marginBasis:'vat_inclusive',
});
assert.equal(parcel(59.9).netProfitEur,12.35);
assert.equal(parcel(59.9).minSellingPriceCeilEur,53.68);
assert.equal(parcel(220).exceeds150Threshold,true);
assert.equal(parcel(220).netProfitEur,null);
console.log('PASS public engine / date, simulation, threshold, target price');
for(const route of ['tools','pricing','rebate','eu-cost','workbench','reconcile','documents']){
  const path=join('dist',route,'index.html');
  const html=readFileSync(path,'utf8');
  assert.ok(html.includes('data-tool="'+route+'"'));
  assert.ok(html.includes('../assets/'));
  for(const [,uri] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    assert.ok(uri.startsWith('../') && existsSync(join(dirname(path),uri)), uri);
  }
}
const home=readFileSync('dist/index.html','utf8');
assert.ok(home.includes('data-tool="tools"') && home.includes('data-home'));
const plugin=readFileSync('dist/plugin.html','utf8');
assert.ok(!plugin.includes('data-tool='));
for(const page of [home,plugin])for(const [,uri] of page.matchAll(/(?:href|src)="([^"]+)"/g))assert.ok(uri.startsWith('./') && existsSync(join('dist',uri)), uri);
assert.ok(existsSync('dist/workbench.html') && existsSync('dist/toolbox-notices.txt'));
const standalone=readFileSync('dist-offline/FinTax-免费工具箱.html','utf8');
assert.equal((standalone.match(/<\/script>/gi)||[]).length,1);
assert.ok(standalone.includes("connect-src 'none'"));
assert.ok(standalone.includes('data-tool="tools"') && standalone.includes('id="entry-js"'));
assert.doesNotMatch(standalone, /<script[^>]+src\s*=/i);
console.log('PASS home, plugin page, 7 nested routes, legacy workbench, offline bundle');
