function toggleTheme(){
  const isDark=document.documentElement.getAttribute('data-theme')==='dark';
  if(isDark){document.documentElement.removeAttribute('data-theme');localStorage.setItem('theme','light');}
  else{document.documentElement.setAttribute('data-theme','dark');localStorage.setItem('theme','dark');}
  updateThemeIcon();
}
function updateThemeIcon(){
  const isDark=document.documentElement.getAttribute('data-theme')==='dark';
  const icon=document.querySelector('#themeToggle .material-icons-round');
  if(icon) icon.textContent=isDark?'light_mode':'dark_mode';
}
(function(){
  const saved=localStorage.getItem('theme');
  if(saved==='dark'||(!saved&&window.matchMedia('(prefers-color-scheme: dark)').matches)){
    document.documentElement.setAttribute('data-theme','dark');
  }
  updateThemeIcon();
})();

const DEF_CAT_ID=1,DEF_CAT_NAME='未分类';
let repo={},curFile='',curCatFilter=[],selectedIds=[],editingId=null,sortKey=null,sortDir=1;
let ghConfig={token:'',repo:'',path:''};

const isMobile=()=>window.innerWidth<=768;
function h(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}

let _snkT,_snkH,_snkDone=null;
function showSnack(msg,isErr=false){
  const el=document.getElementById('snackbar');
  document.getElementById('snack-text').textContent=msg;
  const ic=document.getElementById('snack-icon');
  ic.textContent=isErr?'error_outline':'check_circle';
  ic.style.color=isErr?'#FFB3B3':'#A8C7FA';
  clearTimeout(_snkT);clearTimeout(_snkH);
  if(_snkDone){el.removeEventListener('animationend',_snkDone);_snkDone=null;}
  el.classList.remove('show','hide');
  el.style.visibility='visible';
  el.style.animation='none';
  void el.offsetWidth;
  el.style.animation='';
  el.classList.add('show');
  _snkT=setTimeout(()=>{
    el.classList.remove('show');el.classList.add('hide');
    _snkDone=()=>{
      el.classList.remove('hide');
      el.style.visibility='hidden';
      el.style.animation='';
      _snkDone=null;
    };
    el.addEventListener('animationend',_snkDone,{once:true});
    _snkH=setTimeout(()=>{if(_snkDone){el.removeEventListener('animationend',_snkDone);_snkDone();}},420);
  },2500);
}

function getCurFile(){return repo[curFile]||{coins:[],categories:[]}}
function getCurCoins(){return getCurFile().coins}
function getCurCats(){fixData();return getCurFile().categories}
function autoSave(){
  try{localStorage.setItem('coinRepo_v3',JSON.stringify(repo))}
  catch(e){showSnack('本地存储已满，数据可能未保存！',true);console.error(e)}
}
function fixData(){
  const f=repo[curFile];if(!f)return;
  if(!Array.isArray(f.categories))f.categories=[];
  if(!f.categories.some(c=>c.id===DEF_CAT_ID))f.categories.unshift({id:DEF_CAT_ID,name:DEF_CAT_NAME});
  f.categories.forEach(c=>{c.id=Number(c.id)});
  if(!Array.isArray(f.coins))f.coins=[];
  const maxId=f.coins.reduce((m,c)=>Math.max(m,Number(c.id)||0),0);
  const valid=f.categories.map(c=>c.id);
  f.coins.forEach((c,i)=>{
    if(!c.id||isNaN(Number(c.id)))c.id=maxId+i+1;
    c.id=Number(c.id);
    if(!Array.isArray(c.categoryIds))c.categoryIds=[Number(c.categoryId)||DEF_CAT_ID];
    c.categoryIds=c.categoryIds.map(x=>Number(x)).filter(x=>!isNaN(x)&&x>0);
    c.categoryIds=c.categoryIds.filter(x=>valid.includes(x));
    if(!c.categoryIds.length)c.categoryIds=[DEF_CAT_ID];
  });
}
function getCatName(id){const c=getCurCats().find(c=>c.id===Number(id));return c?c.name:DEF_CAT_NAME}
function catBadges(item){
  const arr = item.categoryIds || [];
  if (!arr.length) return '<span class="cat-badges"><span class="cat-badge">未分类</span></span>';
  return '<span class="cat-badges">' + arr.map(cid=>`<span class="cat-badge">${h(getCatName(cid))}</span>`).join('') + '</span>';
}
function esc(s){return s.replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;')}
function getFiltered(){
  fixData();let list=[...getCurCoins()];
  if(curCatFilter&&curCatFilter.length){list=list.filter(c=>curCatFilter.every(catId=>(c.categoryIds||[]).includes(catId)))}
  const kw=((isMobile()?document.getElementById('mobileSearchInput'):document.getElementById('searchInput'))?.value||'').toLowerCase().trim();
  if(kw)list=list.filter(c=>c.name.toLowerCase().includes(kw)||(c.type&&c.type.toLowerCase().includes(kw)));
  if(sortKey){list.sort((a,b)=>{
    if(sortKey==='price')return((Number(a.price)||0)-(Number(b.price)||0))*sortDir;
    if(sortKey==='count')return((Number(a.count)||0)-(Number(b.count)||0))*sortDir;
    const ka=sortKey==='cat'?getCatName((a.categoryIds&&a.categoryIds[0])||DEF_CAT_ID):sortKey==='name'?a.name:(a.type||'');
    const kb=sortKey==='cat'?getCatName((b.categoryIds&&b.categoryIds[0])||DEF_CAT_ID):sortKey==='name'?b.name:(b.type||'');
    return ka.localeCompare(kb,'zh-CN')*sortDir;
  })}
  return list;
}

function init(){
  try{
    const s=localStorage.getItem('coinRepo_v3');if(s){try{repo=JSON.parse(s)}catch{repo={}}}
    if(!Object.keys(repo).length){const old=localStorage.getItem('coinFileRepository');if(old){try{repo=JSON.parse(old)}catch{}}}
    if(!Object.keys(repo).length){const d='我的纪念币库存.json';repo[d]={coins:[],categories:[{id:DEF_CAT_ID,name:DEF_CAT_NAME}]}}
    curFile=Object.keys(repo)[0];fixData();loadGHConfig();renderAll();updateResponsive();
  }catch(e){console.error(e)}
}

function _updateDrawerFileSection(){
  const m=isMobile();
  ['drawerFileSection','drawerFileList','drawerFileDivider'].forEach(id=>{
    const el=document.getElementById(id);
    if(!el)return;
    el.style.display=m?(id==='drawerFileSection'?'flex':''):'none';
  });
}
function updateResponsive(){
  const m=isMobile();
  document.getElementById('mobileSearchBtn').style.display=m?'flex':'none';
  const emptyEl=document.getElementById('emptyHint');
  if(emptyEl)emptyEl.textContent=m?'暂无数据，请点击右下角「+」新增':'暂无数据，请点击右上角「+」新增纪念币';
  _updateDrawerFileSection();
  if(!m){
    const msb=document.getElementById('mobileSearchBar');
    if(msb){msb.style.display='none';document.getElementById('mobileSearchInput').value='';}
  }
}
let _resizeTimer=null;
window.addEventListener('resize',()=>{
  clearTimeout(_resizeTimer);
  _resizeTimer=setTimeout(()=>{
    updateResponsive();
    renderList();
    updateDrawerSub();
    updateGHStatus();
    if(!isMobile())closeDrawer();
  },100);
});

function renderAll(){renderFileList();renderCatChips();renderCatOptions();renderList();updateDrawerSub();updateGHStatus()}
function updateDrawerSub(){
  const el=document.getElementById('drawerSub');
  if(el){const n=getCurCoins().length;el.textContent=`${curFile} · ${n}条记录`}
  const tt=document.getElementById('topBarTitle');
  if(tt)tt.textContent=isMobile()?curFile.replace(/\.json$/,''):'纪念币库存管理';
}
function updateGHStatus(){
  const ok=!!(ghConfig.token&&ghConfig.repo);
  const banner=document.getElementById('ghBanner');if(banner)banner.style.display=ok?'none':'flex';
  const u=document.getElementById('syncUpBtn'),d=document.getElementById('syncDnBtn');
  if(u)u.style.display=(!isMobile()&&ok)?'flex':'none';
  if(d)d.style.display=(!isMobile()&&ok)?'flex':'none';
}

function openDrawer(){
  if(_animRaf){cancelAnimationFrame(_animRaf);_animRaf=null;}
  const d=document.getElementById('drawer');
  const ov=document.getElementById('drawer-overlay');
  _updateDrawerFileSection();
  d.style.transition='';
  d.style.transform='';
  d.classList.add('open');
  _tdrawerOpen=true;
  _clearDrawerDrag();
  ov.style.visibility='visible';
  ov.style.transition='opacity .26s cubic-bezier(.4,0,.2,1)';
  requestAnimationFrame(()=>{ov.style.opacity='1';ov.style.pointerEvents='all';});
}
function closeDrawer(){
  if(_animRaf){cancelAnimationFrame(_animRaf);_animRaf=null;}
  const d=document.getElementById('drawer');
  const ov=document.getElementById('drawer-overlay');
  d.style.transition='';
  d.style.transform='';
  d.classList.remove('open');
  _tdrawerOpen=false;
  _clearDrawerDrag();
  ov.style.transition='opacity .26s cubic-bezier(.4,0,.2,1)';
  requestAnimationFrame(()=>{
    ov.style.opacity='0';
    ov.style.pointerEvents='none';
  });
  setTimeout(()=>{
    if(!_tdrawerOpen){
      ov.style.visibility='hidden';
      ov.style.transition='';
    }
  },300);
}
function renderDrawerFileList(){
  const names=Object.keys(repo);
  const fl=document.getElementById('drawerFileList');
  if(!fl)return;
  fl.innerHTML=names.map(n=>`
    <div class="drawer-item${n===curFile?' drawer-item-active':''}" onclick="switchFile('${esc(n)}');closeDrawer()">
      <span class="material-icons-round">${n===curFile?'radio_button_checked':'radio_button_unchecked'}</span>
      <span class="drawer-item-text" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(n.replace(/\.json$/,''))}</span>
      ${names.length>1?`<button onclick="event.stopPropagation();closeFile('${esc(n)}')" style="width:28px;height:28px;border-radius:50%;border:none;background:transparent;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:background .12s" onmouseover="this.style.background='var(--error-c)'" onmouseout="this.style.background='transparent'"><span class="material-icons-round" style="font-size:15px;color:var(--on-surface-v)">close</span></button>`:''}
    </div>`).join('');
}

function renderFileList(){
  const names=Object.keys(repo);
  document.getElementById('fileList').innerHTML=names.map(n=>`
    <div class="file-item${n===curFile?' active':''}" onclick="switchFile('${esc(n)}')">
      <span class="material-icons-round" style="font-size:16px">description</span>
      <span class="file-item-name">${h(n)}</span>
      ${names.length>1?`<button class="file-item-close" onclick="event.stopPropagation();closeFile('${esc(n)}')"><span class="material-icons-round">close</span></button>`:''}
    </div>`).join('');
  renderDrawerFileList();
}
function addNewFile(){
  const name=prompt('请输入新的库存文件名（不含扩展名）');if(!name?.trim())return;
  let n=name.trim();
  if(!n.endsWith('.json'))n=n+'.json';
  if(repo[n]){showSnack('文件名已存在！',true);return}
  repo[n]={coins:[],categories:[{id:DEF_CAT_ID,name:DEF_CAT_NAME}]};
  curFile=n;curCatFilter=[];selectedIds=[];editingId=null;autoSave();renderAll();updateBatchBar();showSnack('新建文件成功！')
}
function switchFile(name){
  if(!repo[name])return;curFile=name;curCatFilter=[];selectedIds=[];editingId=null;
  fixData();renderAll();updateBatchBar();if(isMobile())closeDrawer();
}
function closeFile(name){
  if(Object.keys(repo).length<=1){showSnack('至少保留一个文件！',true);return}
  if(!confirm(`确定关闭文件【${name}】吗？相关数据将从本地删除，建议先导出备份！`))return;
  delete repo[name];curFile=Object.keys(repo)[0];curCatFilter=[];selectedIds=[];editingId=null;
  fixData();autoSave();renderAll();updateBatchBar();showSnack(`已关闭文件 ${name}`)
}

function renderCatChips(){
  const cats=getCurCats();const coins=getCurCoins();const total=coins.length;
  const activeArr=curCatFilter||[];
  let html=`<div class="chip${!activeArr.length?' active':''}" onclick="quickFilter(null)">全部<span class="chip-cnt">${total}</span></div>`;
  cats.forEach(c=>{
    const cnt=coins.filter(x=>(x.categoryIds||[]).includes(c.id)).length;
    html+=`<div class="chip${activeArr.includes(c.id)?' active':''}" onclick="quickFilter(${c.id})">${h(c.name)}<span class="chip-cnt">${cnt}</span></div>`;
  });
  document.getElementById('catChips').innerHTML=html;
}
function quickFilter(id){
  if(id===null){curCatFilter=[];}
  else if(id===DEF_CAT_ID){
    if(curCatFilter.length===1&&curCatFilter[0]===DEF_CAT_ID)curCatFilter=[];
    else curCatFilter=[DEF_CAT_ID];
  }else{
    const arr=curCatFilter.filter(x=>x!==DEF_CAT_ID);
    const i=arr.indexOf(id);
    if(i>=0)arr.splice(i,1);else arr.push(id);
    curCatFilter=arr;
  }
  selectedIds=[];renderCatChips();renderList();updateBatchBar();
}

function renderList(){
  const list=getFiltered();
  const isMob=isMobile();
  const emptyState=document.getElementById('emptyState');
  const tableBody=document.getElementById('tableBody');
  if(emptyState)emptyState.classList.toggle('show',list.length===0&&!isMob);
  if(tableBody)tableBody.innerHTML=list.map(item=>{
    const p=Number(item.price)||0,cnt=Number(item.count)||0,sub=(p*cnt).toFixed(2);
    const checked=selectedIds.includes(item.id);
    return `<tr class="${checked?'selected':''}" data-id="${item.id}" onclick="tableTap(${item.id},event)">
      <td class="cell-check"><input type="checkbox" ${checked?'checked':''} onchange="toggleSel(${item.id})"></td>
      <td class="cell-cat">${catBadges(item)}</td>
      <td class="cell-name">${h(item.name)}</td>
      <td class="cell-type">${h(item.type)||'—'}</td>
      <td class="cell-price num">${p.toFixed(2)}</td>
      <td class="cell-count num">${cnt}</td>
      <td class="cell-sub num">${sub}</td>
      <td class="cell-actions"><div class="row-actions">
        <button class="row-btn btn-edit" onclick="editItem(${item.id});event.stopPropagation()"><span class="material-icons-round">edit</span></button>
        <button class="row-btn btn-del" onclick="deleteItem(${item.id});event.stopPropagation()"><span class="material-icons-round">delete</span></button>
      </div></td></tr>`;
  }).join('');
  const sa=document.getElementById('selectAll');
  if(sa)sa.checked=selectedIds.length===list.length&&list.length>0;
  const emptyStateMobile=document.getElementById('emptyStateMobile');
  const cardList=document.getElementById('cardList');
  if(emptyStateMobile)emptyStateMobile.classList.toggle('show',list.length===0&&isMob);
  if(cardList)cardList.innerHTML=list.map(item=>{
    const p=Number(item.price)||0,cnt=Number(item.count)||0,sub=(p*cnt).toFixed(2);
    const checked=selectedIds.includes(item.id);
    return `<div class="coin-card${checked?' selected':''}" data-id="${item.id}" onclick="cardTap(${item.id},event)">
      <div class="card-check"><input type="checkbox" ${checked?'checked':''} onclick="event.stopPropagation()" onchange="toggleSel(${item.id})"></div>
      <div class="card-body">
        ${catBadges(item)}
        <div class="card-name">${h(item.name)}</div>
        <div class="card-sub">${h(item.type?.trim())||'暂无版别/备注'}</div>
        <div class="card-nums"><span>面值 <b>${p.toFixed(2)}</b> 元</span><span>数量 <b>${cnt}</b> 枚</span><span>小计 <b>${sub}</b> 元</span></div>
      </div>
      <div class="card-actions">
        <button class="act-btn act-edit" onclick="editItem(${item.id});event.stopPropagation()"><span class="material-icons-round">edit</span></button>
        <button class="act-btn act-del" onclick="deleteItem(${item.id});event.stopPropagation()"><span class="material-icons-round">delete</span></button>
      </div></div>`;
  }).join('');
  const total=list.reduce((s,c)=>s+(Number(c.count)||0),0);
  const money=Math.round(list.reduce((s,c)=>s+(Number(c.price)||0)*(Number(c.count)||0),0)*100)/100;
  const catLabel=(curCatFilter&&curCatFilter.length)?curCatFilter.map(c=>getCatName(c)).join(' + '):'全部分类';
  document.getElementById('statsBar').innerHTML=`<span class="stat">范围：${catLabel}</span><span class="stat">总数量：<b>${total}</b> 枚</span><span class="stat">总面值：<b>${money.toFixed(2)}</b> 元</span>`;
}
function cardTap(id,e){
  if(!editMode) return;
  if(e.target.tagName==='INPUT'||e.target.closest('button'))return;
  toggleSel(id);
}
function tableTap(id,e){
  if(!editMode) return;
  if(e.target.tagName==='INPUT'||e.target.closest('button'))return;
  toggleSel(id);
}
function sortCol(key){
  if(sortKey===key)sortDir*=-1;else{sortKey=key;sortDir=1}
  document.querySelectorAll('[id^="si-"]').forEach(el=>el.textContent='');
  const el=document.getElementById('si-'+key);if(el)el.textContent=sortDir===1?'arrow_upward':'arrow_downward';
  renderList();
}
function sortByName(){getCurCoins().sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));autoSave();renderList();showSnack('已按名称排序')}
function sortByType(){getCurCoins().sort((a,b)=>(a.type||'').localeCompare(b.type||'','zh-CN',{numeric:true}));autoSave();renderList();showSnack('已按版别排序')}

function toggleSelectAll(checked){selectedIds=checked?getFiltered().map(c=>c.id):[];renderList();updateBatchBar()}
function toggleSel(id){const i=selectedIds.indexOf(id);if(i>=0)selectedIds.splice(i,1);else selectedIds.push(id);renderList();updateBatchBar()}
function clearSelected(){selectedIds=[];renderList();updateBatchBar()}
function updateBatchBar(){
  const bar=document.getElementById('batchBar');
  if(!bar) return;
  bar.classList.toggle('show', editMode);

  const count=document.getElementById('batchCount');
  if(count) count.textContent=selectedIds.length;

  const sel=document.getElementById('batchCatSel');
  if(sel)sel.innerHTML='<option value="">选择分类</option>'+getCurCats().map(c=>`<option value="${c.id}">${h(c.name)}</option>`).join('');

  const area=document.getElementById('tableArea');
  const list=document.getElementById('cardList');
  const stat=document.querySelector('.stats-bar');

  const spTable=document.getElementById('tableSpacer');
  const spCard=document.getElementById('cardSpacer');

  if(editMode){
    requestAnimationFrame(()=>{
      const bh=bar.offsetHeight;
      if(stat) bar.style.bottom=(stat.offsetHeight+10)+'px';
      if(spTable) spTable.style.height=(bh+24)+'px';
      if(spCard) spCard.style.height=(bh+24)+'px';
    });
  }else{
    bar.style.bottom='';
    if(spTable) spTable.style.height='';
    if(spCard) spCard.style.height='';
  }
}
function doBatchCat(){
  const id=Number(document.getElementById('batchCatSel').value);
  const act=document.getElementById('batchCatAction').value;
  if(!id){showSnack('请选择目标分类！',true);return}
  if(!selectedIds.length){showSnack('请选择条目！',true);return}
  const coins=getCurCoins().filter(c=>selectedIds.includes(c.id));
  let msg='';
  if(act==='add'){
    if(id===DEF_CAT_ID){
      let n=0;coins.forEach(c=>{if(c.categoryIds.length!==1||c.categoryIds[0]!==DEF_CAT_ID){c.categoryIds=[DEF_CAT_ID];n++;}});
      msg=n?`已将 ${n} 条设为「未分类」（已清除其他分类）`:'所选条目均已是未分类';
    }else{
      let n=0;coins.forEach(c=>{
        const has=c.categoryIds.includes(id);
        c.categoryIds=c.categoryIds.filter(x=>x!==DEF_CAT_ID);
        if(!has){c.categoryIds.push(id);n++;}
      });
      msg=n?`已为 ${n} 条添加分类「${getCatName(id)}」`:'所选条目均已在该分类中';
    }
  }else if(act==='remove'){
    if(id===DEF_CAT_ID){showSnack('「未分类」为默认分类，无需移除（空分类将自动归入未分类）',true);return}
    let n=0;coins.forEach(c=>{if(c.categoryIds.includes(id)){c.categoryIds=c.categoryIds.filter(x=>x!==id);if(!c.categoryIds.length)c.categoryIds=[DEF_CAT_ID];n++;}});
    msg=n?`已从 ${n} 条移除分类「${getCatName(id)}」`:'所选条目均不在该分类中';
  }else{
    coins.forEach(c=>c.categoryIds=[id]);
    msg=`已将 ${coins.length} 条设置为「${getCatName(id)}」`;
  }
  selectedIds=[];fixData();autoSave();renderAll();updateBatchBar();showSnack(msg)
}
function batchDelete(){
  if(!selectedIds.length){showSnack('请选择条目！',true);return}
  if(!confirm(`确定删除所选 ${selectedIds.length} 条记录吗？`))return;
  const f=getCurFile();f.coins=f.coins.filter(c=>!selectedIds.includes(c.id));
  if(selectedIds.includes(editingId))editingId=null;
  selectedIds=[];fixData();autoSave();renderAll();updateBatchBar();showSnack('批量删除成功！')
}

function openBatchEditModal(){
  if(!selectedIds.length){showSnack('请选择要编辑的条目！',true);return}
  const coins=getCurCoins();
  const items=coins.filter(c=>selectedIds.includes(c.id));
  if(!items.length){showSnack('所选条目不存在！',true);return}
  document.getElementById('beCount').textContent=items.length;
  document.getElementById('batchEditList').innerHTML=items.map(c=>{
    const cnt=Math.max(0,parseInt(c.count)||0);
    const p=(Number(c.price)||0).toFixed(2);
    return `<div class="be-item">
      <div class="be-info">
        <div class="be-name">${h(c.name)}</div>
        <div class="be-sub">${catBadges(c)}<span>面值 <b>${p}</b> 元 · 当前 <b>${cnt}</b> → 调整后 <b id="be-prev-${c.id}">${cnt}</b> 枚</span></div>
      </div>
      <div class="be-stepper">
        <button class="be-btn" onclick="beStep(${c.id},-1)" aria-label="减少">−</button>
        <input class="be-count" id="be-delta-${c.id}" type="number" value="0" placeholder="±数量" oninput="beInput(${c.id})" onchange="beInput(${c.id})">
        <button class="be-btn" onclick="beStep(${c.id},1)" aria-label="增加">+</button>
      </div>
    </div>`;
  }).join('');
  document.getElementById('batchEditModal').classList.add('open');
}
function closeBatchEditModal(){document.getElementById('batchEditModal').classList.remove('open')}
function beStep(id,delta){
  const el=document.getElementById('be-delta-'+id);if(!el)return;
  let v=(parseInt(el.value)||0)+delta;
  el.value=v;beInput(id);
}
function beInput(id){
  const el=document.getElementById('be-delta-'+id);if(!el)return;
  let v=parseInt(el.value);
  if(isNaN(v))v=0;
  el.value=v;
  const coin=getCurCoins().find(c=>c.id===id);
  const prev=document.getElementById('be-prev-'+id);
  if(coin&&prev){
    const cur=Math.max(0,parseInt(coin.count)||0);
    const next=cur+v;
    prev.textContent=next;
    prev.style.color=next<0?'var(--error)':'var(--on-surface)';
  }
}
function saveBatchEdit(){
  const coins=getCurCoins();
  const problems=[];
  const apply=[];
  selectedIds.forEach(id=>{
    const coin=coins.find(c=>c.id===id);if(!coin)return;
    const el=document.getElementById('be-delta-'+id);if(!el)return;
    const v=parseInt(el.value)||0;
    const cur=Math.max(0,parseInt(coin.count)||0);
    if(cur+v<0)problems.push(coin.name);
    else apply.push({coin,next:cur+v});
  });
  if(problems.length){
    if(problems.length===1)showSnack(`出库数量超出库存：「${problems[0]}」调整后库存为负数，未保存！`,true);
    else showSnack(`有 ${problems.length} 条出库数量超出库存，已取消保存！`,true);
    return;
  }
  let changed=0;
  apply.forEach(a=>{if(Number(a.coin.count)!==a.next){a.coin.count=a.next;changed++;}});
  if(changed){autoSave();renderAll();updateBatchBar();showSnack(`已更新 ${changed} 条库存`);}
  else{showSnack('数量无变化');}
  closeBatchEditModal();
}

function renderCatOptions(){
  const el=document.getElementById('fCats');if(!el)return;
  el.innerHTML=getCurCats().map(c=>`<label class="cat-check"><input type="checkbox" value="${c.id}" onchange="onCatCheck(this)"><span>${h(c.name)}</span></label>`).join('');
}
function onCatCheck(el){
  const id=Number(el.value);
  if(id===DEF_CAT_ID){
    if(el.checked)document.querySelectorAll('#fCats input').forEach(i=>{if(Number(i.value)!==DEF_CAT_ID)i.checked=false;});
  }else{
    if(el.checked)document.querySelectorAll('#fCats input').forEach(i=>{if(Number(i.value)===DEF_CAT_ID)i.checked=false;});
  }
}

function openAddModal(){
  editingId=null;document.getElementById('addModalTitle').textContent='新增纪念币';
  document.getElementById('saveBtnTxt').textContent='新增';
  renderCatOptions();clearAddForm();
  (curCatFilter||[]).forEach(cid=>{
    const inp=document.querySelector(`#fCats input[value="${cid}"]`);
    if(inp)inp.checked=true;
  });
  document.getElementById('addModal').classList.add('open');
  if(!isMobile())setTimeout(()=>document.getElementById('fName').focus(),300);
}
function closeAddModal(){document.getElementById('addModal').classList.remove('open')}
function clearAddForm(){
  ['fName','fType','fPrice','fCount'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=''});
  document.querySelectorAll('#fCats input').forEach(i=>i.checked=false);
}
function editItem(id){
  const item=getCurCoins().find(c=>c.id===id);if(!item){showSnack('找不到该条目！',true);return}
  editingId=id;renderCatOptions();
  document.getElementById('addModalTitle').textContent='编辑纪念币';
  document.getElementById('saveBtnTxt').textContent='保存修改';
  document.querySelectorAll('#fCats input').forEach(i=>{
    i.checked=(item.categoryIds||[]).includes(Number(i.value));
  });
  document.getElementById('fName').value=item.name;
  document.getElementById('fType').value=item.type||'';
  document.getElementById('fPrice').value=item.price;
  document.getElementById('fCount').value=item.count;
  document.getElementById('addModal').classList.add('open');
}
function doSave(){
  const name=document.getElementById('fName').value.trim();if(!name){showSnack('请填写名称！',true);return}
  const catIds=[...document.querySelectorAll('#fCats input:checked')].map(i=>Number(i.value));
  const categoryIds=catIds.length?catIds:[DEF_CAT_ID];
  const type=document.getElementById('fType').value.trim();
  const price=parseFloat(document.getElementById('fPrice').value)||0;
  const count=parseInt(document.getElementById('fCount').value)||0;
  const coins=getCurCoins();
  if(typeof editingId==='number'&&!isNaN(editingId)){
    const idx=coins.findIndex(c=>c.id===editingId);
    if(idx>=0){Object.assign(coins[idx],{categoryIds,name,type,price,count});showSnack('修改成功！')}
  }else{
    const newId=coins.length>0?Math.max(...coins.map(c=>c.id))+1:1;
    coins.push({id:newId,categoryIds,name,type,price,count});showSnack('新增成功！')
  }
  editingId=null;curCatFilter=[];fixData();autoSave();renderAll();closeAddModal()
}
function deleteItem(id){
  if(!confirm('确定删除该纪念币吗？'))return;
  const f=getCurFile();f.coins=f.coins.filter(c=>c.id!==id);
  if(editingId===id)editingId=null;selectedIds=selectedIds.filter(i=>i!==id);
  fixData();autoSave();renderAll();updateBatchBar();showSnack('删除成功！')
}

function openCatModal(){renderCatList();document.getElementById('catModal').classList.add('open')}
function closeCatModal(){document.getElementById('catModal').classList.remove('open')}
function renderCatList(){
  const cats=getCurCats();
  document.getElementById('catList').innerHTML=cats.map((c,i)=>{
    const isDef=c.id===DEF_CAT_ID;
    return `
    <div class="cat-row">
      <span class="cat-row-name">${h(c.name)}</span>
      ${isDef?'<span class="cat-row-def">默认分类</span>':`
        <button class="row-btn btn-move" onclick="moveCat(${c.id},-1)" ${i===1?'disabled':''}><span class="material-icons-round">arrow_upward</span></button>
        <button class="row-btn btn-move" onclick="moveCat(${c.id},1)" ${i===cats.length-1?'disabled':''}><span class="material-icons-round">arrow_downward</span></button>
        <button class="row-btn btn-edit" onclick="editCategory(${c.id})"><span class="material-icons-round">edit</span></button>
        <button class="row-btn btn-del" onclick="deleteCategoryM(${c.id})"><span class="material-icons-round">delete</span></button>`}
    </div>`;
  }).join('');
}
function moveCat(id,dir){
  const cats=getCurCats();
  const i=cats.findIndex(c=>c.id===id);
  if(i<=0)return;
  const j=i+dir;
  if(j<=0||j>=cats.length)return;
  [cats[i],cats[j]]=[cats[j],cats[i]];
  autoSave();renderCatOptions();renderCatChips();renderCatList();showSnack('分类顺序已调整');
}
function doAddCat(){
  const name=document.getElementById('newCatInput').value.trim();if(!name){showSnack('请输入分类名称！',true);return}
  const cats=getCurCats();if(cats.find(c=>c.name===name)){showSnack('分类名称已存在！',true);return}
  const newId=(cats.length>0?Math.max(...cats.map(c=>c.id)):0)+1;cats.push({id:newId,name});
  autoSave();renderCatOptions();renderCatChips();renderCatList();
  document.getElementById('newCatInput').value='';showSnack('分类添加成功！')
}
function editCategory(id){
  const cats=getCurCats();const c=cats.find(x=>x.id===id);if(!c)return;
  const n=prompt('输入新分类名称',c.name);if(!n?.trim())return;
  if(cats.find(x=>x.name===n.trim()&&x.id!==id)){showSnack('名称已存在！',true);return}
  c.name=n.trim();autoSave();renderAll();renderCatList();showSnack('分类修改成功！')
}
function deleteCategoryM(id){
  if(id===DEF_CAT_ID){showSnack('默认分类不可删除！',true);return}
  if(!confirm('确定删除该分类？该分类下的纪念币将从该分类中移除，若不属于其他分类，将自动归入【未分类】'))return;
  const f=getCurFile();
  f.coins.forEach(c=>{c.categoryIds=c.categoryIds.filter(x=>x!==id);if(!c.categoryIds.length)c.categoryIds=[DEF_CAT_ID]});
  f.categories=f.categories.filter(c=>c.id!==id);
  curCatFilter=curCatFilter.filter(x=>x!==id);
  autoSave();renderAll();renderCatList();showSnack('分类删除成功！')
}

function toggleMobileSearch(){
  const bar=document.getElementById('mobileSearchBar');
  const hidden=bar.style.display==='none'||!bar.style.display;
  bar.style.display=hidden?'block':'none';
  if(hidden)setTimeout(()=>document.getElementById('mobileSearchInput').focus(),100);
  else{document.getElementById('mobileSearchInput').value='';renderList()}
}
function closeMobileSearch(){
  document.getElementById('mobileSearchBar').style.display='none';
  document.getElementById('mobileSearchInput').value='';renderList();
}

function triggerImport(){document.getElementById('importInput').click()}
function handleImportFile(e){
  const file=e.target.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=ev=>{
    try{
      const data=JSON.parse(ev.target.result);let imp={};
      if(Array.isArray(data)){imp={coins:data.map((c,i)=>({...c,id:i+1,categoryIds:[DEF_CAT_ID]})),categories:[{id:DEF_CAT_ID,name:DEF_CAT_NAME}]}}
      else if(data.coins&&data.categories){imp=data;if(!imp.categories.some(c=>c.id===DEF_CAT_ID))imp.categories.unshift({id:DEF_CAT_ID,name:DEF_CAT_NAME})}
      else{showSnack('文件格式不正确！',true);return}
      const isNew=confirm('导入为新文件？\n【确定】导入为新文件\n【取消】覆盖当前文件');
      if(isNew){let name=file.name;if(repo[name]){name=prompt('文件名已存在，请输入新名称',name.replace(/\.json$/,''));if(!name?.trim())return;name=name.trim();if(!name.endsWith('.json'))name+='.json';if(repo[name]){showSnack('文件名已存在！',true);return}}repo[name]=imp;curFile=name}
      else{if(!confirm('确定覆盖当前文件吗？'))return;repo[curFile]=imp}
      selectedIds=[];editingId=null;fixData();autoSave();renderAll();updateBatchBar();showSnack('导入成功！')
    }catch(err){showSnack('导入失败：格式错误',true);console.error(err)}
  };reader.readAsText(file);e.target.value='';
}
function manualSave(){
  const blob=new Blob([JSON.stringify(getCurFile(),null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=curFile;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  showSnack(`已导出文件 ${curFile}`)
}
function clearAll(){
  if(!confirm('确定清空当前库存吗？此操作不可恢复！'))return;
  getCurFile().coins=[];selectedIds=[];editingId=null;fixData();autoSave();renderAll();updateBatchBar();showSnack('已清空当前库存！')
}

function loadGHConfig(){try{const s=localStorage.getItem('coinGHConfig');if(s)ghConfig=JSON.parse(s)}catch{}updateGHStatus()}
function openGHModal(){
  document.getElementById('ghToken').value=ghConfig.token||'';
  document.getElementById('ghRepo').value=ghConfig.repo||'';
  document.getElementById('ghPath').value=ghConfig.path||'';
  document.getElementById('ghModal').classList.add('open');
}
function closeGHModal(){
  document.getElementById('ghModal').classList.remove('open');
  const r=document.getElementById('ghTestResult');if(r)r.style.display='none';
}
function doSaveGH(){
  const t=document.getElementById('ghToken').value.trim();
  const r=document.getElementById('ghRepo').value.trim();
  const p=document.getElementById('ghPath').value.trim();
  if(!t||!r||!p){showSnack('请填写完整的配置信息！',true);return}
  if(!/^[^/]+\/[^/]+$/.test(r)){showSnack('仓库格式错误，应为「用户名/仓库名」',true);return}
  ghConfig={token:t,repo:r,path:p};localStorage.setItem('coinGHConfig',JSON.stringify(ghConfig));
  closeGHModal();updateGHStatus();showSnack('GitHub 配置已保存！')
}
function clearGHConfig(){
  if(!confirm('确定清除 GitHub 配置吗？'))return;
  ghConfig={token:'',repo:'',path:''};localStorage.removeItem('coinGHConfig');
  closeGHModal();updateGHStatus();showSnack('已清除 GitHub 配置！')
}
async function syncToGitHub(){
  if(!ghConfig.token){showSnack('请配置 GitHub Token！',true);return}
  if(!ghConfig.repo||!ghConfig.path){showSnack('请完善 GitHub 配置！',true);return}
  showSnack('正在同步到 GitHub...');
  try{
    const content=btoa(unescape(encodeURIComponent(JSON.stringify(repo,null,2))));
    const url=`https://api.github.com/repos/${ghConfig.repo}/contents/${ghConfig.path}`;
    const headers={Authorization:`Bearer ${ghConfig.token}`,Accept:'application/vnd.github.v3+json','Content-Type':'application/json'};
    let sha='';
    try{
      const r=await fetch(url,{headers});
      if(r.ok){const d=await r.json();sha=d.sha||'';}
      else if(r.status===404){sha='';}
      else if(r.status===401){showSnack('Token 无效或权限不足，请检查配置！',true);return}
      else if(r.status===403){showSnack('Token 权限不足，需要 repo Contents 写入权限！',true);return}
    }catch{}
    const body={message:`更新纪念币数据 ${new Date().toLocaleString('zh-CN')}`,content};
    if(sha)body.sha=sha;
    const res=await fetch(url,{method:'PUT',headers,body:JSON.stringify(body)});
    if(res.ok){
      showSnack(sha?'已同步到 GitHub！':'已创建文件并同步到 GitHub！');
    }else{
      const e=await res.json();
      const hint=res.status===404?`找不到仓库或路径，请确认仓库「${ghConfig.repo}」存在、路径「${ghConfig.path}」正确`:
                 res.status===401?'Token 无效，请重新生成':
                 res.status===403?'Token 权限不足，需要 repo 写入权限':
                 (e.message||'未知错误');
      showSnack(`同步失败：${hint}`,true);
    }
  }catch(e){showSnack('同步失败，请检查网络连接！',true);console.error(e)}
}
async function syncFromGitHub(){
  if(!ghConfig.token||!ghConfig.repo||!ghConfig.path){showSnack('请完善 GitHub 配置！',true);return}
  showSnack('正在从 GitHub 拉取...');
  try{
    const url=`https://api.github.com/repos/${ghConfig.repo}/contents/${ghConfig.path}`;
    const headers={Authorization:`Bearer ${ghConfig.token}`,Accept:'application/vnd.github.v3+json'};
    const res=await fetch(url,{headers});
    if(!res.ok){
      let hint='未知错误';
      try{const e=await res.json();hint=e.message||hint;}catch{}
      if(res.status===404)hint=`找不到文件，请确认仓库「${ghConfig.repo}」与路径「${ghConfig.path}」正确`;
      else if(res.status===401)hint='Token 无效，请重新生成';
      else if(res.status===403)hint='Token 权限不足，需要 repo 读取权限';
      showSnack(`拉取失败：${hint}`,true);return;
    }
    const data=await res.json();
    const decoded=decodeURIComponent(escape(atob(data.content.replace(/\n/g,''))));
    const parsed=JSON.parse(decoded);
    if(typeof parsed==='object'&&!Array.isArray(parsed)){
      if(!confirm('从云端拉取将覆盖本地全部数据，是否继续？'))return;
      repo=parsed;curFile=Object.keys(repo)[0]||'数据.json';fixData();autoSave();renderAll();updateBatchBar();showSnack('已从 GitHub 拉取数据！')
    }else showSnack('云端数据格式异常！',true)
  }catch(e){showSnack('拉取失败，请检查网络连接！',true);console.error(e)}
}
async function testGHConfig(){
  const t=document.getElementById('ghToken').value.trim();
  const r=document.getElementById('ghRepo').value.trim();
  const p=document.getElementById('ghPath').value.trim();
  const result=document.getElementById('ghTestResult');
  if(!t||!r){result.style.display='block';result.style.background='var(--error-c)';result.style.color='var(--error)';result.textContent='请填写 Token 和仓库名';return}
  result.style.display='block';result.style.background='var(--surface-c)';result.style.color='var(--on-surface-v)';result.textContent='测试中...';
  try{
    const repoUrl=`https://api.github.com/repos/${r}`;
    const repoRes=await fetch(repoUrl,{headers:{Authorization:`Bearer ${t}`,Accept:'application/vnd.github.v3+json'}});
    if(repoRes.status===401||repoRes.status===403){
      result.style.background='var(--error-c)';result.style.color='var(--error)';
      result.textContent='✗ Token 无效或权限不足，需要 repo Contents 读写权限';return;
    }
    if(repoRes.status===404){
      result.style.background='var(--error-c)';result.style.color='var(--error)';
      result.textContent=`✗ 找不到仓库「${r}」，请检查名称是否正确`;return;
    }
    if(!repoRes.ok){
      result.style.background='var(--error-c)';result.style.color='var(--error)';
      result.textContent=`✗ 仓库请求失败 (${repoRes.status})`;return;
    }
    if(p){
      const fileUrl=`https://api.github.com/repos/${r}/contents/${p}`;
      const fileRes=await fetch(fileUrl,{headers:{Authorization:`Bearer ${t}`,Accept:'application/vnd.github.v3+json'}});
      if(fileRes.ok){
        result.style.background='#E6F4EA';result.style.color='#1E6B37';
        result.textContent=`✓ 连接成功，文件已存在`;
      }else if(fileRes.status===404){
        result.style.background='#FFF3E0';result.style.color='#E65100';
        result.textContent=`⚠ 仓库连接成功，但路径「${p}」下文件不存在，同步时将自动创建`;
      }else{
        result.style.background='var(--error-c)';result.style.color='var(--error)';
        result.textContent=`✗ 文件路径请求失败 (${fileRes.status})`;
      }
    }else{
      result.style.background='#E6F4EA';result.style.color='#1E6B37';
      result.textContent=`✓ 仓库连接成功，请填写文件路径后再次测试`;
    }
  }catch(e){
    result.style.background='var(--error-c)';result.style.color='var(--error)';
    result.textContent='✗ 网络错误，请检查连接';
  }
}

let _animRaf=null;
function _easeInOut(t){return t<0.5?2*t*t:1-Math.pow(-2*t+2,2)/2}
function closeMobilePanel(){closeDrawer();}

let _tx=0,_ty=0,_tmode=null,_tmoved=false,_tdrawerOpen=false;
function _getDrawerRatio(){
  const d=document.getElementById('drawer');
  const tx=new DOMMatrix(getComputedStyle(d).transform).m41;
  const W=d.offsetWidth||300;
  return Math.max(0,Math.min(1,(tx+W)/W));
}
function _setDrawerBlur(px){document.documentElement.style.setProperty('--drawer-blur',px+'px')}
function _clearDrawerDrag(){
  document.getElementById('drawer').classList.remove('drag');
  document.documentElement.style.removeProperty('--drawer-blur');
}
function _animateDrawer(fromRatio,toRatio,duration,onDone){
  if(_animRaf)cancelAnimationFrame(_animRaf);
  const d=document.getElementById('drawer');
  const ov=document.getElementById('drawer-overlay');
  d.style.transition='none';
  ov.style.transition='none';
  const W=d.offsetWidth||300,start=performance.now();
  ov.style.visibility='visible';ov.style.pointerEvents='none';
  function frame(now){
    const t=Math.min(1,(now-start)/duration);
    const e=_easeInOut(t);
    const ratio=fromRatio+(toRatio-fromRatio)*e;
    d.style.transform='translateX('+((ratio-1)*W)+'px)';
    ov.style.opacity=ratio*0.42;
    ov.style.pointerEvents=ratio>0.5?'all':'none';
    _setDrawerBlur(ratio*2);
    if(t<1){_animRaf=requestAnimationFrame(frame);}
    else{
      _animRaf=null;
      _clearDrawerDrag();
      if(toRatio===0){
        d.style.transform='';d.classList.remove('open');
        ov.style.visibility='hidden';ov.style.opacity='0';ov.style.pointerEvents='none';
      } else {
        d.style.transform='';d.classList.add('open');
        ov.style.pointerEvents='all';
      }
      if(onDone)onDone();
    }
  }
  _animRaf=requestAnimationFrame(frame);
}
function _commitDrawer(open){
  if(_animRaf)cancelAnimationFrame(_animRaf);
  _tdrawerOpen=open;
  const from=_getDrawerRatio();
  if(open){
    _updateDrawerFileSection();
    _animateDrawer(from,1,280,()=>{
      const d=document.getElementById('drawer');
      d.style.transition='';d.style.transform='';
      d.classList.add('open');
    });
  } else {
    _animateDrawer(from,0,280,()=>{
      const d=document.getElementById('drawer');
      d.style.transition='';d.style.transform='';
      d.classList.remove('open');
      const ov=document.getElementById('drawer-overlay');
      ov.style.visibility='hidden';ov.style.opacity='0';ov.style.transition='';
    });
  }
}
document.addEventListener('touchstart',e=>{
  if(!isMobile())return;
  _tx=e.touches[0].clientX;_ty=e.touches[0].clientY;
  _tmoved=false;_tmode=null;
  const drawerOpen=document.getElementById('drawer').classList.contains('open');
  _tdrawerOpen=drawerOpen;
  if(drawerOpen){_tmode='close';}
  else if(_tx<40){_tmode='open';}
},{passive:true});
document.addEventListener('touchmove',e=>{
  if(!isMobile()||!_tmode)return;
  const dx=e.touches[0].clientX-_tx;
  const dy=Math.abs(e.touches[0].clientY-_ty);
  if(!_tmoved){
    if(dy>Math.abs(dx)&&dy>10){_tmode=null;return;}
    if(Math.abs(dx)<5)return;
    _tmoved=true;
    if(_animRaf)cancelAnimationFrame(_animRaf);
    const d=document.getElementById('drawer');
    const ov=document.getElementById('drawer-overlay');
    d.style.transition='none';
    ov.style.transition='none';
    ov.style.visibility='visible';
    d.classList.add('drag');
    if(_tmode==='open'){
      _updateDrawerFileSection();
      d.style.transform='translateX(-100%)';
    }
  }
  const d=document.getElementById('drawer');
  const ov=document.getElementById('drawer-overlay');
  const W=d.offsetWidth||300;
  const base=_tdrawerOpen?1:0;
  let ratio=base+dx/W;ratio=Math.max(0,Math.min(1,ratio));
  d.style.transform='translateX('+((ratio-1)*W)+'px)';
  _setDrawerBlur(ratio*2);
  ov.style.opacity=ratio*0.42;
  ov.style.pointerEvents=ratio>0.5?'all':'none';
},{passive:true});
document.addEventListener('touchend',e=>{
  if(!isMobile()||!_tmode){_tmode=null;_tmoved=false;return;}
  if(!_tmoved){_tmode=null;return;}
  const dx=e.changedTouches[0].clientX-_tx;
  const d=document.getElementById('drawer');
  const W=d.offsetWidth||300;
  const base=_tdrawerOpen?1:0;
  const ratio=base+dx/W;
  _commitDrawer(_tmode==='open'?ratio>0.3:ratio>0.6);
  _tmode=null;_tmoved=false;
},{passive:true});

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeDrawer();closeAddModal();closeCatModal();closeGHModal();closeBatchEditModal();closeWmModal()}
});

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
else init();


const WM_LIMIT=20;
function getWatermarkCfg(){
  try{const s=localStorage.getItem('coinWatermark');if(s){const o=JSON.parse(s);if(o&&typeof o.text==='string')return {text:o.text,text2:typeof o.text2==='string'?o.text2:'',enabled:o.enabled!==false};}}catch{}
  return {text:'',text2:'',enabled:false};
}
let _wmCfg=getWatermarkCfg();
function updateWmCounts(){
  const set=(id,val)=>{const el=document.getElementById(id);el.textContent=val.length+'/'+WM_LIMIT;el.classList.toggle('over',val.length>WM_LIMIT)};
  set('wmCount1',document.getElementById('wmTextInput').value);
  set('wmCount2',document.getElementById('wmTextInput2').value);
}
function createWatermark(){
  document.querySelectorAll(".watermark-item").forEach(d=>d.remove());
  if(!_wmCfg.enabled)return;
  const parts=[_wmCfg.text,_wmCfg.text2].filter(Boolean);
  if(!parts.length)return;
  const fs=Math.max(20,Math.min(30,Math.max(...parts.map(p=>p.length))<=4?30:26));
  const w=document.documentElement.offsetWidth;
  const h=document.documentElement.offsetHeight;
  for(let x=-fs;x<w+fs;x+=fs*6){
    for(let y=-fs;y<h+fs;y+=fs*8){
      const div=document.createElement("div");
      div.className="watermark-item";
      div.style.left=x+"px";
      div.style.top=y+"px";
      div.style.fontSize=fs+"px";
      parts.forEach(t=>{const ln=document.createElement("div");ln.innerText=t;div.appendChild(ln)});
      document.body.appendChild(div);
    }
  }
}
function toggleWmInput(){
  const on=document.getElementById('wmSwitch').checked;
  document.getElementById('wmTextInput').disabled=!on;
  document.getElementById('wmTextInput2').disabled=!on;
}
function openWmModal(){
  document.getElementById('wmSwitch').checked=!!_wmCfg.enabled;
  document.getElementById('wmTextInput').value=_wmCfg.text;
  document.getElementById('wmTextInput2').value=_wmCfg.text2;
  toggleWmInput();
  updateWmCounts();
  document.getElementById('wmModal').classList.add('open');
  setTimeout(()=>{if(_wmCfg.enabled)document.getElementById('wmTextInput').focus()},60);
}
function closeWmModal(){document.getElementById('wmModal').classList.remove('open')}
function doSaveWm(){
  const on=document.getElementById('wmSwitch').checked;
  const r1=document.getElementById('wmTextInput').value;
  const r2=document.getElementById('wmTextInput2').value;
  if(r1.length>WM_LIMIT||r2.length>WM_LIMIT){showSnack('水印文字超出字数限制！');return;}
  const v1=r1.trim(),v2=r2.trim();
  _wmCfg={text:v1,text2:v2,enabled:on};
  localStorage.setItem('coinWatermark',JSON.stringify(_wmCfg));
  createWatermark();
  closeWmModal();
  showSnack(on&&(v1||v2)?'水印已更新！':'水印已关闭');
}
createWatermark();
window.addEventListener("resize",createWatermark);

/* ===== 编辑模式 ===== */
let editMode = false;
function toggleEditMode(force) {
  editMode = (typeof force === 'boolean') ? force : !editMode;
  document.body.classList.toggle('editing', editMode);
  const txt = document.getElementById('editToggleText');
  const ic = document.querySelector('#editToggle .material-icons-round');
  if (txt) txt.textContent = editMode ? '取消编辑' : '编辑';
  if (ic) ic.textContent = editMode ? 'close' : 'edit';

  if (editMode) {
    renderList();
    updateBatchBar();
  } else {
    // 先让退场动画跑完，再重建 DOM；否则新节点直接是隐藏态，看不到过渡
    selectedIds = [];
    updateBatchBar();
    clearTimeout(window._editExitTimer);
    window._editExitTimer = setTimeout(() => renderList(), 340);
  }
}

function enterEditAndSelect(id) {
  if (!editMode) toggleEditMode(true);
  if (!selectedIds.includes(id)) selectedIds.push(id);
  renderList();
  updateBatchBar();
}

let _pressTimer = null;
function _clearPress() { if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; } }
document.addEventListener('touchstart', e => {
  const row = e.target.closest('tr[data-id], .coin-card[data-id]');
  if (!row || editMode) return;
  if (e.target.closest('button, input')) return;
  _clearPress();
  const id = Number(row.dataset.id);
  _pressTimer = setTimeout(() => {
    _pressTimer = null;
    if (navigator.vibrate) navigator.vibrate(28);
    enterEditAndSelect(id);
  }, 2000);
}, { passive: true });
document.addEventListener('touchend', _clearPress, { passive: true });
document.addEventListener('touchcancel', _clearPress, { passive: true });
document.addEventListener('touchmove', _clearPress, { passive: true });

/* ===== 外观菜单 ===== */
function openThemeMenu(e) {
  if (e) e.stopPropagation();
  const m = document.getElementById('themeMenu');
  if (!m) return;
  const btn = (e && e.currentTarget) ? e.currentTarget : document.getElementById('themeToggle');
  if (btn) {
    const r = btn.getBoundingClientRect();
    m.style.top = (r.bottom + 8) + 'px';
    m.style.right = Math.max(12, window.innerWidth - r.right) + 'px';
  }
  markThemeItem();
  m.classList.add('open');
}
function markThemeItem() {
  const cur = localStorage.getItem('theme') || 'auto';
  const items = Array.from(document.querySelectorAll('.segmented-item'));
  items.forEach((b, i) => {
    const on = b.dataset.mode === cur;
    b.classList.toggle('is-selected', on);
    if (on) {
      const seg = b.closest('.segmented');
      if (seg) seg.style.setProperty('--seg-i', i);
    }
  });
}
function applyTheme(mode) {
  localStorage.setItem('theme', mode);
  let dark;
  if (mode === 'auto') dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  else dark = (mode === 'dark');
  if (dark) document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  const ic = document.querySelector('#themeToggle .material-icons-round');
  if (ic) ic.textContent = mode === 'auto' ? 'brightness_auto' : (dark ? 'dark_mode' : 'light_mode');
  markThemeItem();
  const m = document.getElementById('themeMenu');
  if (m) m.classList.remove('open');
}
document.addEventListener('click', e => {
  const m = document.getElementById('themeMenu');
  if (m && !e.target.closest('.theme-menu') && !e.target.closest('#themeToggle')) m.classList.remove('open');
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if ((localStorage.getItem('theme') || 'auto') === 'auto') applyTheme('auto');
});
(function initTheme() { applyTheme(localStorage.getItem('theme') || 'auto'); })();

/* ===== 弹窗下拉关闭 ===== */
(function bindModalDrag() {
  document.querySelectorAll('.modal-box').forEach(box => {
    let startY = 0, dy = 0, dragging = false;
    box.addEventListener('touchstart', e => {
      // 输入类控件聚焦或按在输入控件上时不启动下拉
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
      if (e.target.closest('input, textarea, select')) return;
      const body = box.querySelector('.modal-body');
      if (body && e.target.closest('.modal-body') && body.scrollTop > 0) return;
      startY = e.touches[0].clientY;
      dy = 0;
      dragging = true;
      box.style.transition = 'none';
    }, { passive: true });
    box.addEventListener('touchmove', e => {
      if (!dragging) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      const scale = 1 - Math.min(dy / 2600, .04);
      box.style.transform = 'translateY(' + dy + 'px) scale(' + scale + ')';
    }, { passive: true });
    const finish = () => {
      if (!dragging) return;
      dragging = false;
      box.style.transition = '';
      box.style.transform = '';
      if (dy > 110) {
        const ov = box.closest('.modal-overlay');
        if (ov) ov.classList.remove('open');
      }
      dy = 0;
    };
    box.addEventListener('touchend', finish);
    box.addEventListener('touchcancel', finish);
  });
})();

/* ===== 浮层点击关闭（输入焦点时只失焦） ===== */
let _lastFocusEl = null;
function _snapFocus() { _lastFocusEl = document.activeElement; }
document.addEventListener('mousedown', _snapFocus, true);
document.addEventListener('touchstart', _snapFocus, { capture: true, passive: true });

function overlayClose(e, closeFn) {
  if (e.target !== e.currentTarget) return;
  const el = _lastFocusEl;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
    _lastFocusEl = null;
    setTimeout(() => { try { el.blur(); } catch (err) {} }, 0);
    return;
  }
  _lastFocusEl = null;
  if (typeof closeFn === 'function') closeFn();
}
