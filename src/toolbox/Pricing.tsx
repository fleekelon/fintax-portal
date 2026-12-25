import { useState } from 'react';
import { Download, ClipboardPaste, Plus, Trash2 } from 'lucide-react';
import { exportTable, isMangled, readTable, tidyNumber } from './catalog';
import { cents, quote, amount, decimal } from './money.mjs';
import { Editor, Field, Reset, useUnsaved } from './Shared';

const initial = [
  ['折叠收纳盒','600','39.00','24.80','0'],
  ['旅行分装瓶','320','26.80','17.60','0.85'],
  ['桌面置物架','180','86.00','68.50','-4.00'],
  ['帆布托特包','400','49.90','33.00','0.60'],
];
const headings=['商品 / SKU','件数','原单价','原单件成本','其他成本变化'];
const params=['每件运费变化','原平台费率','新平台费率'];
const first=['2.00','10','12'];
const money=(n:bigint)=>(n<0?'−':'')+'¥'+amount(n<0?-n:n);
const limit=2000;

function calculate(row:string[],ship:bigint|null,r0:bigint|null,r1:bigint|null){
  const price=cents(row[2]), cost=cents(row[3]), d=cents(row[4],{signed:true});
  const n=/^\d{1,7}$/.test(row[1].trim()) ? BigInt(row[1].trim()) : 0n;
  const errors=[!row[0].trim()||row[0].length>96,n<1n,!price,cost===null,d===null];
  if(cost!==null&&d!==null&&ship!==null&&cost+ship+d<0n)errors[4]=true;
  const q=errors.some(Boolean)||price===null||cost===null||d===null||ship===null||r0===null||r1===null
    ? null:quote(price,cost,ship+d,n,r0,r1);
  return {q,errors};
}

export default function Pricing(){
  const [rows,setRows]=useState(initial), [focus,select]=useState(0), [terms,setTerms]=useState(first);
  const [data,setData]=useState<string|null>(null),[error,warn]=useState('');
  const [page,jump]=useState(0),size=25;
  const [saved,setSaved]=useState<{rows:string[][];terms:string[]}>({rows:initial,terms:first});
  const changed=rows!==initial||terms!==first;
  useUnsaved(changed&&(rows!==saved.rows||terms!==saved.terms));
  const [ship,r0,r1]=terms.map((v,i)=>cents(v,i?{max:9999n}:{signed:true}));
  const ratesOK=[ship,r0,r1].every(v=>v!==null);
  const all=rows.map(r=>calculate(r,ship,r0,r1));
  const invalid=all.findIndex(x=>!x.q);
  const ready=invalid<0;
  const selected=all[focus]?.q;
  let before=0n,after=0n,withPrice=0n,count=0,units=0n;
  for(const {q} of all)if(q){
    before+=q.original*q.qty;after+=q.current*q.qty;withPrice+=q.kept*q.qty;units+=q.qty;
    if(q.price>q.oldPrice)count++;
  }
  function replace(next:string[][], index=0){
    setRows(next);select(index);jump(Math.floor(index/size));
  }
  function paste(){
    const lines=readTable(data??'',5);
    if(lines.length&&/^(商品|SKU|商品 ?\/ ?SKU)$/i.test(lines[0].cells[0])&&lines[0].cells[1]==='件数')lines.shift();
    if(!lines.length||lines.length>limit)return warn(`请粘贴 1 至 2,000 行，当前识别到 ${lines.length.toLocaleString()} 行。`);
    const grid:string[][]=[];
    for(const {line,cells} of lines){
      if(cells.length!==5)return warn(`第 ${line} 行有 ${cells.length} 列，需要 5 列。成本变化没有则填 0。`);
      if(isMangled(cells[0]))return warn(`第 ${line} 行的 SKU「${cells[0]}」已被 Excel 改成科学计数法。请把该列设为文本并重填，再复制。`);
      const row=cells.map((x,j)=>{
        const value=j?tidyNumber(x):x;
        return j===1&&/^(\d+|\d{1,3}(,\d{3})+)(\.0+)?$/.test(value)?value.replace(/,|\.0+$/g,''):value;
      });
      const wrong=problems(row);
      if(wrong)return warn(`第 ${line} 行：${wrong}。`);
      grid.push(row);
    }
    replace(grid);setData(null);
  }
  function problems(row:string[]){
    const {errors}=calculate(row,ship,r0,r1);
    if(!errors.some(Boolean))return '';
    if(errors[4]&&!errors[3]&&cents(row[4],{signed:true})!==null)return '成本减少太多，新单件成本不能为负';
    return '请核对'+headings.filter((_,j)=>errors[j]).map(x=>`「${x}」`).join('');
  }
  function csv(){
    if(!ready)return;
    setSaved({rows,terms});
    exportTable([[...headings,'运费变化','原费率(%)','新费率(%)','原单件结余','不调价单件结余','本批不调价影响','建议单价','调价后单件结余'],
      ...rows.map((row,i)=>{
        const q=all[i].q!;
        return [row[0],Number(q.qty),...row.slice(2).map(v=>Number(decimal(cents(v,{signed:true})!))),
          ...[ship!,r0!,r1!,q.original,q.current,q.impact,q.price,q.kept].map(v=>Number.isSafeInteger(Number(v))?Number(decimal(v)):decimal(v).replace('-','−'))];
      })],'FinTax-调价试算-含成本');
  }
  return <>
    <div className="split">
      <div className="metric">
        <span>{!ready?'等待修正输入':after<before?'维持原价 · 本批结余减少':after>before?'维持原价 · 本批结余增加':'维持原价 · 本批结余变化'}</span>
        <strong>{ready?money(after<before?before-after:after-before):'—'}</strong>
        <div className="numbers">{['原预计结余','不调价结余','按建议价销售'].map((x,i)=><div key={x}><span>{x}</span><b>{ready?money([before,after,withPrice][i]):'—'}</b></div>)}</div>
      </div>
      <div className="box">
        <div className="ft-flex"><h2>试算条件</h2><Reset onClick={()=>{
          if(changed&&!confirm('恢复四行示例并清空本次输入？'))return;
          setTerms(first);replace(initial);
        }}/></div>
        <div className="fields three">{params.map((x,i)=><Field key={x} label={x} invalid={[ship,r0,r1][i]===null} value={terms[i]} onChange={v=>setTerms(terms.map((a,j)=>j===i?v:a))} unit={i?'%':'元'}/>)}</div>
        <p className={ratesOK?'note':'error'}>{ratesOK?'原成本含原运费，不含平台扣费。成本减少填负数。':'金额保留两位小数，平台费率为 0 至 99.99%。'}</p>
      </div>
    </div>
    <section className="box gridbox">
      <div className="ft-flex"><div><h2>商品清单 <small>{rows===initial?'示例数据':'自填数据'}</small></h2>
        {ready?<p className="note">{rows.length} 款 · {units.toLocaleString()} 件 · {count} 款建议提价</p>:ratesOK&&<button className="plain error" onClick={()=>jump(Math.floor(invalid/size))}>第 {invalid+1} 行：{problems(rows[invalid])}</button>}</div>
        <div className="actions"><button onClick={()=>{setData('');warn('')}}><ClipboardPaste/>从 Excel 粘贴</button><button className="solid" disabled={!ready} onClick={csv}><Download/>导出 CSV</button></div>
      </div>
      <div className="table-wrap"><table className="prices"><thead><tr>{[...headings,'单件结余 · 原 → 新','不调价总影响','建议单价',''].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{rows.slice(page*size,(page+1)*size).map((row,k)=>{
        const i=page*size+k,{q,errors}=all[i];
        return <tr key={i} className={i===focus?'sel':''}>
          {row.map((v,j)=><td key={j} data-label={headings[j]}><input value={v} maxLength={j?20:96} aria-invalid={errors[j]} aria-label={`第${i+1}行${headings[j]}`} inputMode={j===0?'text':j===1?'numeric':'decimal'} onFocus={()=>select(i)} onChange={ev=>setRows(rows.map((r,h)=>h!==i?r:r.map((b,t)=>t===j?ev.target.value:b)))}/></td>)}
          <td data-label="单件结余 · 原 → 新">{q?amount(q.original)+' → '+amount(q.current):'—'}</td>
          <td data-label="不调价总影响" className={q&&q.impact<0?'loss':'gain'}>{q?amount(q.impact):'—'}</td>
          <td data-label="建议单价"><button disabled={!q} className="unit" onClick={()=>select(i)}>{q?amount(q.price):'—'}</button></td>
          <td><button className="plain" aria-label={`移除第${i+1}行`} disabled={rows.length===1} onClick={()=>replace(rows.filter((_,h)=>h!==i),Math.min(i,rows.length-2))}><Trash2/></button></td>
        </tr>
      })}</tbody></table></div>
      <div className="ft-flex compact"><button className="plain" disabled={rows.length>=limit} onClick={()=>replace([...rows,['','1','','','0']],rows.length)}><Plus/>添加商品</button>
        {rows.length>size&&<div className="actions"><button disabled={!page} onClick={()=>{jump(page-1);select((page-1)*size)}}>上一页</button>{page+1} / {Math.ceil(rows.length/size)}<button disabled={(page+1)*size>=rows.length} onClick={()=>{jump(page+1);select((page+1)*size)}}>下一页</button></div>}
        <span className="note">仅本页保留输入 · 导出含成本</span>
      </div>
    </section>
    {selected&&<p className="explain"><b>{rows[focus][0]}　</b>建议单价 {money(selected.price)} − 新成本 {money(selected.newCost)} − 扣费 {money(selected.fees)} = 单件结余 {money(selected.kept)}。{selected.previous!==null?'再少一分只剩 '+money(selected.previous)+'，低于原来的 '+money(selected.original)+'。':'无需提价即可保住原单件结余。'}</p>}
    <details className="instructions"><summary>计算口径与使用限制</summary><p>费用按每件成交价乘以平台费率，四舍五入到分。新成本为原成本、运费变化和其他单件成本变化之和。建议价为不低于原价、足以保住原单件结余金额的最低分位价格。销量不变，未填入成本的税费、退货、汇率变化不计入。点击表内建议单价查看该行说明。</p></details>
    {data!==null&&<Editor title="粘贴商品清单" close={()=>setData(null)}>
      <p>从 Excel 按顺序复制五列，最多 2,000 行。可以包含与下方一致的表头。成本变化没有则填 0。超过 11 位的数字 SKU，请先在 Excel 里设为文本。</p>
      <p><b>{headings.join('　')}</b></p>
      <textarea aria-label="粘贴商品清单" placeholder="请在这里粘贴五列数据" value={data} onChange={e=>{setData(e.target.value);warn('')}} onPaste={e=>{
        // 上千行交给文本框原生粘贴会卡几秒，直接写入。
        const text=e.clipboardData.getData('text/plain');
        if(text.length<20000)return;
        e.preventDefault();
        const box=e.currentTarget;
        setData(box.value.slice(0,box.selectionStart)+text+box.value.slice(box.selectionEnd));warn('');
      }}/>
      {error&&<p role="alert" className="error">{error}</p>}<button className="solid full" onClick={paste}>用粘贴数据替换清单</button></Editor>}
  </>
}
