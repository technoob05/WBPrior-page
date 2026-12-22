const WB = {
  hosts: [
    // name, [base corrupt, sensor, optical, geom], [with WBPrior ...]
    ["MuSeNet",    [35.26,35.82,31.40,39.95],[43.89,43.56,42.31,46.90]],
    ["MCCG",       [18.53,10.85,7.62,50.25], [25.59,18.05,11.94,61.13]],
    ["CCR",        [37.82,26.85,31.72,68.90],[41.44,28.82,34.71,76.79]],
    ["MEAN",       [33.43,24.47,22.38,67.91],[38.23,27.28,27.93,75.56]],
    ["DAC",        [56.46,54.36,45.82,76.64],[62.38,58.49,52.97,84.29]],
    ["CAMP",       [37.36,27.03,29.11,70.41],[45.51,36.97,36.87,75.54]],
    ["Sample4Geo", [57.34,53.38,47.26,80.39],[62.34,55.97,53.96,87.65]],
  ],
  matched: {clean:[94.27,97.00], corrupt:[50.93,59.12]},
  standalone: [["DenseUAV",61.80,72.12],["SUES-200",61.70,60.13]],
  groups: ["All nine","Sensor noise","Blur and pixels","Geometry"],
  C: {ink:"#1b2430",mut:"#5c6773",line:"#d5dae0",slot:"#7d8793",wb:"#d9600f",host:"#2563a8",
      p:["#1c9cc7","#2458c4","#c93384","#c99700"]}
};
/* Part prototypes for diagonal Gaussians. patches: [{m:[x,y], s:[sx,sy], w}] */
WB.proto = (P, rule) => {
  const W = P.reduce((a,p)=>a+p.w,0), av = f => [0,1].map(d => P.reduce((a,p)=>a+p.w/W*f(p,d),0));
  const m = av((p,d)=>p.m[d]);
  if (rule==="slot") return {m, s:[0,0]};
  if (rule==="var")  return {m, s:av((p,d)=>p.s[d]**2).map(Math.sqrt)};
  return {m, s:av((p,d)=>p.s[d])};
};
WB.w2 = (a,b) => [0,1].reduce((t,d)=>t+(a.m[d]-b.m[d])**2+(a.s[d]-b.s[d])**2,0);
WB.cost = (P,q) => {const W=P.reduce((a,p)=>a+p.w,0); return P.reduce((t,p)=>t+p.w/W*WB.w2(p,q),0)};
WB.ell = (g,c,o={}) => `<ellipse cx="${g.m[0]}" cy="${g.m[1]}" rx="${Math.max(g.s[0],.01)}" ry="${Math.max(g.s[1],.01)}" fill="${c}" fill-opacity="${o.f??.16}" stroke="${c}" stroke-width="${o.sw??2}" ${o.dash?`stroke-dasharray="${o.dash}"`:""}/><circle cx="${g.m[0]}" cy="${g.m[1]}" r="${o.r??4}" fill="${c}"/>`;
/* Dumbbell chart: host alone against host + WBPrior. k: 0 all, 1 sensor, 2 optical, 3 geometry. t in [0,1] animates. */
WB.hostChart = (k=0,o={}) => {
  const {C,hosts}=WB, w=o.w??900, rh=o.rh??62, L=o.L??190, R=o.R??110, fs=o.fs??26, T=fs*2.0;
  const H=T+rh*hosts.length+fs*1.7, t=o.t??1, max=k===3?100:70, x=v=>L+(w-L-R)*v/max;
  let s=`<svg viewBox="0 0 ${w} ${H}" role="img" aria-label="Recall at 1 for seven retrievers, alone and with WBPrior" font-family="inherit" font-size="${fs}">`;
  for(let v=0;v<=max;v+=k===3?25:10) s+=`<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${T+rh*hosts.length}" stroke="${C.line}" stroke-width="1.5"/><text x="${x(v)}" y="${H-fs*.4}" text-anchor="middle" fill="${C.mut}" font-size="${fs*.82}">${v}</text>`;
  s+=`<circle cx="${L+fs*.4}" cy="${fs*.7}" r="${fs*.34}" fill="${C.slot}"/><text x="${L+fs}" y="${fs}" fill="${C.mut}">alone</text><circle cx="${L+fs*5}" cy="${fs*.7}" r="${fs*.42}" fill="${C.wb}"/><text x="${L+fs*5.7}" y="${fs}" fill="${C.wb}" font-weight="600">with WBPrior</text>`;
  hosts.forEach(([n,a,b],i)=>{const y=T+rh*(i+.5), p=Math.min(1,Math.max(0,t*2.2-i*.18)), v=a[k]+(b[k]-a[k])*p;
    s+=`<text x="${L-fs*.7}" y="${y+fs*.34}" text-anchor="end" fill="${C.ink}">${n}</text><line x1="${x(a[k])}" x2="${x(v)}" y1="${y}" y2="${y}" stroke="${C.wb}" stroke-width="${fs*.26}" opacity=".45"/><circle cx="${x(a[k])}" cy="${y}" r="${fs*.34}" fill="${C.slot}"/>`;
    if(p>0) s+=`<circle cx="${x(v)}" cy="${y}" r="${fs*.42}" fill="${C.wb}"/><text x="${x(v)+fs*.7}" y="${y+fs*.34}" fill="${C.wb}" font-weight="600" opacity="${p}">+${(b[k]-a[k]).toFixed(2)}</text>`;});
  return s+"</svg>";
};
/* Slot mean against barycenter, same model otherwise. */
WB.matchedChart = (o={}) => {
  const {C,matched}=WB, w=o.w??900, fs=o.fs??28, bh=o.bh??54, t=o.t??1, L=fs*6.4, R=fs*3.6, x=v=>(w-L-R)*v/100;
  let y=0, s="";
  [["Clean images","clean"],["Corrupted images","corrupt"]].forEach(([lab,k])=>{
    s+=`<text x="0" y="${y+fs}" fill="${C.ink}" font-weight="600">${lab}</text>`; y+=fs*1.5;
    [["slot mean",C.slot,0],["barycenter",C.wb,1]].forEach(([n,c,j])=>{const v=matched[k][j];
      s+=`<text x="${L-fs*.6}" y="${y+bh*.5+fs*.35}" text-anchor="end" fill="${C.mut}">${n}</text><rect x="${L}" y="${y}" width="${x(v)*t}" height="${bh}" fill="${c}"/><text x="${L+x(v)*t+fs*.4}" y="${y+bh*.5+fs*.35}" fill="${c}" font-weight="700" opacity="${t?1:0}">${(v*t).toFixed(2)}</text>`; y+=bh*1.16;});
    y+=fs*.9;});
  return `<svg viewBox="0 0 ${w} ${y-fs*.8}" role="img" aria-label="Recall at 1 of the slot mean and the barycenter" font-family="inherit" font-size="${fs}">${s}</svg>`;
};
if (typeof module!=="undefined") module.exports=WB;
