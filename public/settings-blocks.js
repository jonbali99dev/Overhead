// Keep the actual inputs and their listeners when moving them into summaries.
export function collapseSettings(container){
 for(const section of [...container.children]){
  if(section.tagName!=='SECTION')continue;
  const heading=section.querySelector(':scope > h2');if(!heading)continue;
  const block=document.createElement('details');
  for(const attribute of section.attributes)block.setAttribute(attribute.name,attribute.value);
  block.classList.add('settings-block');block.open=heading.textContent==='Canvas';
  const summary=document.createElement('summary'),title=document.createElement('span');
  title.className='settings-title';title.textContent=heading.textContent;summary.append(title);
  const input=section.querySelector('[data-setting="clockEnabled"],#metro-enabled,[data-setting="live"]');
  if(input){
   const oldLabel=input.closest('label'),toggle=document.createElement('label');toggle.className='summary-toggle';
   input.setAttribute('aria-label',`Enable ${heading.textContent.toLowerCase()}`);
   toggle.append(input,document.createTextNode('Enabled'));summary.append(toggle);oldLabel?.remove();
   toggle.addEventListener('click',event=>event.stopPropagation());
  }
  heading.remove();const content=document.createElement('div');content.className='settings-content';content.append(...section.childNodes);
  block.append(summary,content);section.replaceWith(block);
 }
}
