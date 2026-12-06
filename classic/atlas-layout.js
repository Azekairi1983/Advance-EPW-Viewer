/* Presentation only: move the existing nodes, never clone them or change their handlers. */
(function(){
'use strict';
const panel=document.getElementById('weather-atlas'),upload=document.getElementById('uploadSection');
if(!panel||!upload)return;
const exports=document.getElementById('kq-pdf-workspace'),head=panel.querySelector('.atlas-head'),controls=head.querySelector('.atlas-actions'),frame=panel.querySelector('.atlas-map-frame'),search=panel.querySelector('.atlas-sidebar');
const media=matchMedia('(min-width: 1050px)');
const nodes=[upload,exports,head,controls,frame,search],anchors=nodes.map(node=>{const anchor=document.createComment('atlas-layout-anchor');node.before(anchor);return anchor;});
const left=document.createElement('div'),right=document.createElement('div'),toolbar=document.createElement('div');
left.className='kq-atlas-column kq-atlas-left';right.className='kq-atlas-column kq-atlas-right';toolbar.className='atlas-head';
let compact=false;
function sync(){
 const active=panel.classList.contains('active');
 exports.hidden=!active;
 const view=document.getElementById('viewClimateResults');if(view)view.hidden=!active;
 const next=media.matches&&active;
 if(next===compact)return;
 compact=next;
 if(next){
  panel.append(left,right);left.append(upload,head,frame);right.append(exports,toolbar,search);toolbar.append(controls);
  panel.classList.add('kq-compact-atlas');
 }else{
  nodes.forEach((node,i)=>anchors[i].after(node));
  left.remove();right.remove();toolbar.remove();panel.classList.remove('kq-compact-atlas');
 }
}
new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['class']});media.addEventListener('change',sync);sync();
})();
