import { useState } from 'react';
import { Download, Info, ArrowUpRight } from 'lucide-react';
// @ts-expect-error the synchronized public ESM engine is maintained by dsh-fintax
import { exportRebateCancelImpact, euLowValueParcel } from '../vendor/fintax/lib/calc.js';
import { Reset, Field } from './Shared';
import { exportTable } from './catalog';

type Values=Record<string,string>;
const products=[
  ['', '自填调整前后退税率'],['nev_67','新能源汽车 · 降率清单'],
  ['bamboo_ecig_24','竹木制品等 · 取消清单'],['battery_22','电池 · 分期调整清单'],['pv_general','光伏等 · 取消清单'],
];
const rebate:Values={purchase:'113000', fob:'135600', cost:'0', vat:'13', product:'nev_67',date:'',old:'',next:'',mode:'dated',cancel:'tax'};
const parcel:Values={price:'59.90',purchase:'18',shipping:'6',vat:'19',fee:'15', hs:'1',returns:'0',other:'0',target:'15',warehouse:'8',basis:'gross'};
type Pairs=[string,string][];
type Outcome={amount:string;label:string;lines:Pairs;message:string;more:string[];notes:string[];canExport:boolean};
const display=(v:number|null,unit='¥')=>v==null?'—':(v<0?'−':'')+unit+Math.abs(v).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=(v:number)=>{const n=Number(v.toFixed(2));return (n<0?'−':'')+Math.abs(n)+'%'};
function eu(a:Values):Outcome{
  const r=euLowValueParcel({
    sellingPriceEur:+a.price, purchaseCostEur:+a.purchase, directShippingEur:+a.shipping, vatRate:+a.vat/100,
    commissionRate:+a.fee/100, commissionOnVatInclusive:a.basis==='gross', hsLineCount:+a.hs,
    returnRate:+a.returns/100, otherVariableCostEur:+a.other, targetMarginRate:+a.target/100,
    euWarehouseTotalLogisticsEur:+a.warehouse, marginBasis:'vat_inclusive',
  });
  const euros=(n:number|null)=>display(n,'€');
  const wh=r.breakdown.planComparison.euWarehouse;
  if(r.exceeds150Threshold) return {label:'超过低值直邮测算范围',amount:'待核对',lines:[['内在价值',euros(r.intrinsicValueExclVatEur)],['海外仓单件净利',euros(wh.netProfitEur)]],
    message:'本单内在价值超过 €150，低值直邮利润及反推售价暂停，请另核常规清关成本。',more:r.steps,notes:r.warnings,canExport:false};
  const diff=Math.round((r.netProfitEur-wh.netProfitEur)*100)/100;
  const canReverse=r.reversePricingFeasibleUnderLowValueRegime&&r.minSellingPriceCeilEur!=null;
  return {amount:euros(r.netProfitEur),label:'直邮 · 预计每单净利',lines:[
    ['直邮净利率',pct(r.netMarginPct)],['达到目标的最低含税售价',canReverse?euros(r.minSellingPriceCeilEur):'需另核'],
    ['海外仓单件净利',euros(wh.netProfitEur)],['内在价值',euros(r.intrinsicValueExclVatEur)],
    ['临时关税 + 处理费',euros(r.euCustomsLevyTotalEur)],['预计佣金',euros(r.commissionEur)]],
    message:(diff===0?'两种履约方式的单件净利相同。':(diff>0?'直邮':'海外仓')+'每单多留 '+euros(Math.abs(diff))+'。')+(canReverse?'':' 目标售价不可行或超出低值范围，请核对。'),
    more:r.steps,notes:r.warnings,canExport:true};
}
function cn(a:Values):Outcome{
  const sim=a.mode==='simulation', manual=!a.product, needsOld=manual||a.product==='bamboo_ecig_24';
  if(!sim&&!a.date)return pending('请填报关单注明的出口日期。尚未出口时可主动切换到政策模拟。');
  if(a.date&&(a.date<'2000-01-01'||a.date>'2099-12-31'))return pending('请核对出口日期，支持 2000 至 2099 年。');
  if(needsOld&&!a.old)return pending('请按商品编码确认原退税率后填写，不能假设未知税率。');
  if(manual&&!a.next)return pending('请输入调整后的退税率。取消退税可填 0，再核对处理分支。');
  if(needsOld&&+a.old>+a.vat || manual&&+a.next>+a.vat)return pending('请复核征税率与退税率，退税率不能高于征税率。');
  const params={
    purchaseGrossCny:+a.purchase,exportFobCny:+a.fob,otherCostsCny:+a.cost,vatRate:+a.vat/100,
    exportDate:a.date,productCategory:a.product,policySimulation:sim,
    ...(needsOld?{oldRebateRate:+a.old/100}:{}),...(manual?{newRebateRate:+a.next/100}:{}),
    cancelAppliesDeemedDomesticVat:a.cancel==='tax',
  };
  const r=exportRebateCancelImpact(params);
  if(r.status!=='calculated')return pending(r.summaryLine);
  if(!needsOld&&params.vatRate<.13){
    const schedule=exportRebateCancelImpact({...params,vatRate:.13});
    if(schedule.oldRebateRate>params.vatRate||schedule.newRebateRate>params.vatRate)
      return pending('征税率低于清单预设的退税率，请核对适用税率，或切换至自填模式。');
  }
  return {amount:display(r.profitDelta),label:(sim?'政策模拟':'按所填日期试算')+' · 整批毛利变化',
    lines:[[r.oldRebateRateAssumed?'调整前 → 后（默认假设）':'调整前 → 后',pct(r.oldRebateRate*100)+' → '+pct(r.newRebateRate*100)],['原毛利',display(r.oldGrossProfit)],['新毛利',display(r.newGrossProfit)],
    ['需增加的整批报价',display(r.fobRaiseNeeded)],['保原毛利的整批 FOB',display(r.requiredFobToKeepProfit)]],
    message:(sim?'模拟假设，非实际申报结果。':'')+(r.oldRebateRateAssumed?(a.date?'原退税率按预设默认假设模拟，非实际申报确定值。':'未填出口日期，原退税率按预设默认假设模拟，非实际申报确定值。'):'')+(manual?'使用自填税率。':'')+
      (r.beforeRebateChange&&!sim?'该出口日期早于政策生效日（'+r.rebateEffectiveDate+'），本次未计取消或下调影响。':'')+
      ((!r.beforeRebateChange||sim)&&r.newRebateRate===0?'取消退税情景，请复核征免分支。':'')+(r.fobRaiseNeeded>0?'保住原毛利额需提价 '+pct(r.fobRaisePct)+'。':'本次条件下无需提价。'),
    more:r.steps,notes:r.warnings,canExport:true};
}
function pending(text:string):Outcome{
  return {amount:'待确认',label:'暂不出具测算结果',lines:[],message:text,more:[],notes:[],canExport:false};
}

function sources(isEu:boolean){
  const refs=isEu?[
    ['欧盟 · 临时关税','https://eur-lex.europa.eu/eli/reg/2026/382/oj/eng'],
    ['欧盟 · 处理费','https://eur-lex.europa.eu/eli/reg_del/2026/2152/oj/eng'],
  ]:[
    ['2026 年第 2 号公告','https://fgk.chinatax.gov.cn/zcfgk/c102416/c5246745/content.html'],
    ['2026 年第 29 号公告','https://szs.mof.gov.cn/zhengcefabu/202610/t20261012_4002592.htm'],
    ['2026 年第 11 号公告','https://zhejiang.chinatax.gov.cn/art/2026/2/2/art_8409_84405.html'],
  ];
  return refs.map(([text,url])=><a key={text} href={url} target="_blank" rel="noreferrer">{text}<ArrowUpRight size={13}/></a>)
}
export default function Tax({kind}:{kind:'rebate'|'eu-cost'}){
  const isEu=kind==='eu-cost', init=isEu?parcel:rebate;
  const [a,set]=useState<Values>(init);
  const change=(key:string,value:string)=>set(current=>({...current,[key]:value}));
  const bad:string[]=[], inputs:Pairs=[];
  const field=(key:string,label:string,unit:string,min=0,max=999999999)=>{
    const val=a[key].trim();
    const invalid=!(key==='hs'?/^\d+$/:/^\d+(?:\.\d{1,2})?$/).test(val)||+val<min||+val>max;
    if(invalid)bad.push(label+'（'+min+' 至 '+max+'）');
    inputs.push([label,val+unit]);
    return <Field label={label} unit={unit} value={a[key]} onChange={v=>change(key,v)} invalid={invalid} placeholder="请填写"/>;
  };
  const choice=(key:string,label:string,opts:string[][])=>{
    inputs.push([label,opts.find(([v])=>a[key]===v)?.[1]||'']);
    return <label className="ft-field wide">{label}<select aria-label={label} value={a[key]} onChange={e=>{
      const value=e.target.value;
      // 退税率跟着商品走，换了类别要重新确认，不能沿用上一类填的数。
      set(now=>({...now,[key]:value,...(key==='product'?{old:'',next:''}:{})}));
    }}>
      {opts.map(([v,t])=><option key={v} value={v}>{t}</option>)}
    </select></label>
  };
  const form=isEu?<>
    {field('price','单件含税售价','€',0.01)}{field('purchase','采购成本','€')}
    {field('shipping','直邮运费','€')}{field('warehouse','海外仓总履约成本','€')}
    {field('vat','目的地 VAT','%',0,100)}{field('fee','平台佣金率','%',0,99.99)}
    {field('hs','计费品目数','项',1,20)}{field('returns','预计退货率','%',0,99.99)}
    {field('other','其他变动成本','€')}{field('target','目标净利率','%',0,99.99)}
    {choice('basis','佣金基数',[['gross','按含税售价'],['net','按不含税价格']])}
  </>:<>
    <div className="wide switch" role="group" aria-label="选择测算模式">
      {[['dated','按出口日期'],['simulation','政策模拟']].map(([k,name])=><button key={k} aria-pressed={a.mode===k} onClick={()=>change('mode',k)}>{name}</button>)}
    </div>
    {choice('product','商品适用清单（需自行确认）',products)}
    <label className="ft-field wide">{a.mode==='dated'?'报关单出口日期':'模拟出口日期（可选）'}<input type="date" min="2000-01-01" max="2099-12-31" value={a.date} onChange={e=>change('date',e.target.value)}/></label>
    {field('purchase','整批含税采购额','元',0.01)}{field('fob','整批离岸价 FOB','元',0.01)}
    {field('cost','其他成本','元')}{field('vat','增值税征税率','%',0,100)}
    {(!a.product||a.product==='bamboo_ecig_24')&&field('old','原退税率','%',0,100)}
    {!a.product&&field('next','新退税率','%',0,100)}
    {a.product!=='nev_67'&&choice('cancel','若取消退税，如何测算',[['tax','按增值税征税情景'],['exempt','按免税不退情景对照']])}
  </>;
  if(!isEu)inputs.unshift(['模式',a.mode==='dated'?'按出口日期':'政策模拟'],['出口日期',a.date||'模拟调整生效后']);
  let r:Outcome;
  try{
    r=bad.length?pending('请检查 '+bad[0]+'，金额和百分比最多两位小数。'):isEu?eu(a):cn(a);
  } catch(e){r=pending(e instanceof Error?e.message:'请核对输入范围。')}
  return <>
    <div className="tax-layout">
      <section className="box">
        <div className="ft-flex"><h2>测算条件</h2><Reset onClick={()=>{if(a===init||confirm('恢复示例数字并清空本次输入？'))set(init)}}/></div>
        <div className="fields">{form}</div>
        <div className="note">{isEu?'示例按低值包裹直邮、平台按所选基数抽佣、退货残值为零试算。海外仓填每单含头程、清关、仓储与尾程的合计。':'预填为模拟金额，仅测算外贸企业购进直接出口的增值税影响。未计消费税、附加等。清单按所选类别推算，不自动识别商品编码。'}</div>
      </section>
      <div>
        <section className="metric">
          <span>{r.label}</span><strong aria-live="polite">{r.amount}</strong>
          <p>{r.message}</p>
          {r.lines.length>0&&<dl>{r.lines.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          {r.canExport&&<button onClick={()=>exportTable([['试算条件','填写值'],...inputs,[r.label,r.amount],...r.lines,['提示',r.message],['口径',isEu?'低值直邮情景测算，未含全部费用':'仅测算增值税变化，需核对适用范围']],isEu?'欧盟直邮试算':'退税影响试算')}><Download/>导出试算 CSV</button>}
          {!isEu&&!a.date&&a.mode==='dated'&&<button onClick={()=>set({...a,date:'2027-04-01',mode:'simulation'})}>按 2027-04-01 出口模拟</button>}
        </section>
        <section className="box footnote"><h3><Info/>使用前请核对</h3>
          <p>{isEu?'低值情景按每个计费品目 €3 临时关税和 €2 处理费测算，品目数不同于件数。内在价值超过 €150 时不显示该情景的直邮利润。':'请按官方附件核对商品编码和适用条件。计划出运请用政策模拟。已出口的货物以报关单所列日期核对。'}</p>
          <div className="refs">{sources(isEu)}</div>
        </section>
      </div>
    </div>
    {r.more.length>0&&<details className="instructions"><summary>查看计算步骤与引擎提示</summary>
      {r.more.map((s,i)=><p key={i}>{s}</p>)}{r.notes.map((s,i)=><p key={'w'+i}>{s}</p>)}
    </details>}
  </>
}
