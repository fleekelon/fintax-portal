import { useState } from 'react';
import { Plus, Download, ClipboardPaste, Pencil, Trash2, FilePlus2 } from 'lucide-react';
import { Editor,Reset,useUnsaved } from './Shared';
import { cents,amount,decimal } from './money.mjs';
import { exportTable, isMangled, readTable, tidyNumber } from './catalog';

const states=['待补件','待复核','已解决'] as const;
type Row={ref:string;due:string;paid:string;owner:string;evidence:string;state:typeof states[number]};
const blank:Row={ref:'',due:'',paid:'',owner:'',evidence:'',state:'待补件'};
const demo:Row[]=[
  {ref:'AMZ-101',due:'13800',paid:'12600',owner:'小林',evidence:'补结算编号与平台放款单',state:'待补件'},
  {ref:'TK-202',due:'9280',paid:'9400',owner:'小夏',evidence:'已补手续费退回单，等复核',state:'待复核'},
  {ref:'AMZ-103',due:'5600',paid:'0',owner:'小林',evidence:'请核对银行入账日期',state:'待补件'},
  {ref:'T-044',due:'3800',paid:'3800',owner:'小周',evidence:'回单编号已核对',state:'已解决'},
];
const labels=['批次 / 单号','应收金额','实收金额','负责人','补件或复核说明'];
const fields=['ref','due','paid','owner','evidence'] as const;
const key=(s:string)=>s.normalize('NFKC').trim().toUpperCase();
const delta=(r:Row)=>cents(r.due)!-cents(r.paid)!;
function validate(r:Row){
  if(!key(r.ref))return '请填批次或单号。';
  if(cents(r.due)===null||cents(r.paid)===null)return '应收和实收须为非负金额，最多两位小数。';
  if(r.state!=='待补件'&&(!r.owner.trim()||!r.evidence.trim()))return '请补充负责人和复核说明。';
  if(fields.some(f=>r[f].length>160))return '单列请控制在 160 字以内。';
  return '';
}

export default function Tracker(){
  const [name,setName]=useState('示例企业 · 11 月'),[rows,setRows]=useState<Row[]>(demo);
  const [filter,setFilter]=useState('全部'), [editor,edit]=useState<'paste'|'record'|'new'|null>(null);
  const [index,setIndex]=useState(-1), [draft,draftRow]=useState<Row>(blank), [message,setMessage]=useState(''), [text,setText]=useState('');
  const pending=rows.filter(r=>r.state!=='已解决'), visible=rows.filter(r=>filter==='全部'||r.state===filter);
  const sum=(sign:number)=>pending.reduce((n,r)=>n+(delta(r)*BigInt(sign)>0n?delta(r)*BigInt(sign):0n),0n);
  const [example,setExample]=useState(true),[saved,setSaved]=useState<Row[]>(demo);
  useUnsaved(!example&&rows.length>0&&rows!==saved);
  function open(type:typeof editor,i=-1){
    setMessage('');setIndex(i);draftRow(rows[i]||blank);setText('');edit(type);
  }
  function save(){
    if(editor==='new'){
      if(!text.trim()||text.length>60)return setMessage('请输入 1 至 60 字的账本名称。');
      if(!example&&rows.length&&!window.confirm('新建会清空当前记录。请先导出需要保留的清单，确认继续？'))return;
      setName(text.trim());setRows([]);
    }else if(editor==='paste'){
      const data=readTable(text,5);
      if(/^应收/.test(data[0]?.cells[1])&&/^实收/.test(data[0]?.cells[2]))data.shift();
      if(data.length>2000||!data.length)return setMessage('请粘贴 1 至 2,000 行。');
      const seen=new Set(rows.map(r=>key(r.ref))),incoming:Row[]=[];
      for(const {line,cells:col} of data){
        if(col.length<3||col.length>5)return setMessage('第 '+line+' 行应为 3 至 5 列。');
        const [ref,,,owner='',evidence='']=col;
        const [due,paid]=[tidyNumber(col[1]),tidyNumber(col[2])];
        if(isMangled(ref))return setMessage('第 '+line+' 行的编号「'+ref+'」已被 Excel 改成科学计数法。请把该列设为文本并重填，再复制。');
        const row={...blank,ref,due,paid,owner,evidence};
        const error=validate(row);
        if(error||seen.has(key(ref)))return setMessage('第 '+line+' 行：'+(error||'编号重复，尚未导入。'));
        seen.add(key(ref));incoming.push(row);
      }
      setRows([...rows,...incoming]);
    }else{
      const error=validate(draft);
      if(error)return setMessage(error);
      if(rows.some((r,j)=>j!==index&&key(r.ref)===key(draft.ref)))return setMessage('这个编号已存在，请编辑原记录。');
      setRows(index===-1?[...rows,draft]:rows.map((r,i)=>i===index?draft:r));
    }
    setFilter('全部');edit(null);
    if(editor==='new')setExample(false);
  }
  function csv(){
    exportTable([['账本',...labels,'差额（应收减实收）','处理状态'],
      ...visible.map(r=>[name,r.ref,Number(decimal(cents(r.due)!)),Number(decimal(cents(r.paid)!)),r.owner,r.evidence,Number(decimal(delta(r))),r.state])],'FinTax-月结差额-'+name+'-'+filter);
    if(filter==='全部')setSaved(rows);
  }
  return <>
    <div className="box ledger">
      <div className="ft-flex"><div><h2>{name}</h2><p className="note">{example?'虚构示例供体验。选择“新建账本”开始自己的清单。':'本次仅管理一家公司和一个期间。关闭或切换工具前请导出。'}</p></div>
        <div className="actions"><Reset onClick={()=>{if(example||confirm('用演示记录替换当前清单？')){setName('示例企业 · 11 月');setRows(demo);setSaved(demo);setExample(true);setFilter('全部')}}}/>
          <button onClick={()=>open('new')}><FilePlus2/>新建账本</button></div>
      </div>
      <div className="numbers">
        <div><span>未清事项</span><b>{pending.length} 笔</b></div>
        <div><span>未清 · 少收</span><b className="loss">¥{amount(sum(1))}</b></div>
        <div><span>未清 · 多收</span><b>¥{amount(sum(-1))}</b></div>
        <div><span>已解决</span><b className="gain">{rows.length-pending.length} 笔</b></div>
      </div>
    </div>
    <section className="box gridbox">
      <div className="ft-flex">
        <div className="filter-row">{['全部',...states].map(t=><button key={t} aria-pressed={filter===t} onClick={()=>setFilter(t)}>{t}</button>)}</div>
        <div className="actions">
          {!example&&<><button onClick={()=>open('record')}><Plus/>新增</button>
          <button onClick={()=>open('paste')}><ClipboardPaste/>粘贴</button></>}
          <button disabled={!visible.length} className="solid" onClick={csv}><Download/>导出当前清单</button>
        </div>
      </div>
      {visible.length?<div className="table-wrap"><table className="ledger-table">
        <thead><tr>{['批次 / 单号','应收','实收','差额','负责人','补件或复核说明','状态','操作'].map(x=><th key={x}>{x}</th>)}</tr></thead>
        <tbody>{visible.map(r=><tr key={r.ref}>
          <td data-label="批次">{r.ref}</td><td data-label="应收">{amount(cents(r.due)!)}</td><td data-label="实收">{amount(cents(r.paid)!)}</td>
          <td data-label="差额" className={delta(r)!==0n&&r.state!=='已解决'?'loss':''}>{amount(delta(r))}</td>
          <td data-label="负责人">{r.owner||'待分配'}</td><td data-label="说明">{r.evidence||'—'}</td>
          <td data-label="状态"><span className={'state s'+states.indexOf(r.state)}>{r.state}</span></td>
          <td><button className="plain" disabled={example} title={example?'示例只供查看，请先新建账本':undefined} aria-label={'编辑 '+r.ref} onClick={()=>open('record',rows.indexOf(r))}><Pencil/>编辑</button></td>
        </tr>)}</tbody>
      </table></div>:<p className="empty">当前没有记录。可新增一笔，或切换筛选条件。</p>}
      <p className="compact note">人民币计价 · 差额 = 应收 − 实收。多收与少收分列，已解决的记录保留原差额，不再计入未清金额。导出包含内部说明。</p>
    </section>
    {editor&&<Editor title={editor==='new'?'新建账本':editor==='paste'?'从 Excel 粘贴':index===-1?'新增差额':'跟进差额'} close={()=>edit(null)}>
      <form onSubmit={e=>{e.preventDefault();save()}}>
        {editor==='new'?<label className="ft-field">企业代号与期间<input placeholder="例如 商户 A · 2026 年 12 月" value={text} onChange={e=>setText(e.target.value)}/></label>:
        editor==='paste'?<><p>依次粘贴编号、应收、实收、负责人、说明。后两列可选，可带表头。全部按人民币和待补件状态追加到「{name}」。</p><textarea aria-label="粘贴明细" value={text} onChange={e=>setText(e.target.value)}/></>:
        <div className="fields">{fields.map((k,i)=><label className={'ft-field '+(i===4?'wide':'')} key={k}>{labels[i]}
          <input value={draft[k]} maxLength={160} onChange={e=>draftRow({...draft,[k]:e.target.value,...(i<3&&draft.state==='已解决'?{state:'待复核' as const}:{})})}/></label>)}
          <label className="ft-field wide">状态<select value={draft.state} onChange={e=>draftRow({...draft,state:e.target.value as Row['state']})}>{states.map(s=><option key={s}>{s}</option>)}</select></label>
        </div>}
        {message&&<p role="alert" className="error">{message}</p>}
        <div className="actions bottom">
          {index>=0&&<button type="button" className="plain error" onClick={()=>{if(confirm('确认删除当前记录？')){setRows(rows.filter((_,j)=>j!==index));edit(null)}}}><Trash2/>删除</button>}
          <button type="submit" className="solid">{editor==='new'?'创建空白账本':editor==='paste'?'确认追加':'保存记录'}</button>
        </div>
      </form>
    </Editor>}
  </>
}
