// Positions are percentages of each group's available horizontal travel.
// Tallawong precedes Bankstown; clamping keeps both on screen without overlap.
export function placeMetroGroups(width,widths,positions,gap=0){
 const [a,b]=widths;
 if(width<=0||a+b+gap>width)return {stacked:true,lefts:[0,0],widths:[width,width]};
 const first=Math.max(0,Math.min(width-a-b-gap,(width-a)*positions[0]/100));
 const second=Math.max(first+a+gap,Math.min(width-b,(width-b)*positions[1]/100));
 return {stacked:false,lefts:[first,second],widths:[a,b]};
}

// Clamp only the actively dragged group. Preserve the other group's measured
// location even if its saved slider had previously been constrained by layout.
export function moveMetroGroup(width,widths,lefts,index,position,gap=0){
 const result=[...lefts],travel=width-widths[index];
 const minimum=index===0?0:lefts[0]+widths[0]+gap;
 const maximum=index===0?lefts[1]-widths[0]-gap:travel;
 result[index]=Math.max(minimum,Math.min(maximum,travel*position/100));
 return result.map((left,i)=>width>widths[i]?left/(width-widths[i])*100:0);
}
