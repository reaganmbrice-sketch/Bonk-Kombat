const fs=require("fs"),vm=require("vm");
const win={}; win.window=win; win.performance={now:()=>0};
const ctx=vm.createContext(win);
for(const f of ["data/moves.js","data/fighters.js","data/fighter_archetypes.js","data/stages.js","engine/fighter.js","engine/ai.js","engine/game.js"]){
  vm.runInContext(fs.readFileSync(f,"utf8"),ctx,{filename:f});
}
const FG=win.FightGame;
const F=FG.DATA.FIGHTERS, S=FG.DATA.STAGES;
const keys=["left","right","up","down","punch","kick","lowPunch","lowKick","block","special","throwBtn","taunt"];
function mkInput(seed){let x=seed>>>0||1;const rnd=()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296};
  const prev=[{},{}];
  return {sample(slot){const held={},pressed={};
    for(const k of keys){const p=["punch","kick","lowPunch","lowKick","special","throwBtn","up","block"].includes(k)?0.06:0.25; held[k]=rnd()<p; pressed[k]=held[k]&&!prev[slot][k];}
    // bias: forward/back + special often
    if(rnd()<0.02){held.special=true;pressed.special=!prev[slot].special;held[rnd()<0.5?"left":"right"]=true;}
    prev[slot]=held; return {held,pressed};}};
}
let fails=0; const seen={};
for(let i=0;i<F.length;i++){
  const a=F[i], b=F[(i+5)%F.length];
  const g=new FG.FightEngine({}); g.suppressSideEffects=false;
  g.startMatch(a,b,S[0],{seed:1234+i,mode:"2P"}); g.mode="2P";
  const inp=mkInput(99+i);
  let frames=0;
  while(frames<4000){
    g.step(inp); frames++;
    for(const f of g.fighters){const m=f.currentMove; if(m&&m.baseKey&&["fwdHP","fwdHK","backSpecial"].includes(m.baseKey)){seen[a.id+":"+m.baseKey]=1;}  if(f.burnDotFrames>0) seen[f.def.id+":burned"]=1;
      for(const k of ["x","y","health","meter"]) if(!Number.isFinite(f[k])){console.log("NaN",f.def.id,k);fails++;}}
    if(g.phase==="FIGHT"&&frames%400===0){
      const snap=g.saveSnapshot(); const inp1=mkInput(777+frames), inp2=mkInput(777+frames);
      const run=(inpt)=>{for(let k=0;k<90;k++)g.step(inpt);return g.computeChecksum()+"|"+g.fighters.map(f=>[f.x.toFixed(2),f.y.toFixed(2),f.health,f.meter,f.burnDotFrames,f.backSpecialCooldown,f.airJumpsUsed,f.parryBonusWindow,f.state].join(",")).join("|")};
      const r1=run(inp1); g.loadSnapshot(snap); const r2=run(inp2);
      if(r1!==r2){console.log("DESYNC",a.id,frames,"\n",r1,"\n",r2);fails++;}
      g.loadSnapshot(snap);
    }
  }
}
console.log("seen moves:",Object.keys(seen).length, Object.keys(seen).filter(k=>k.includes("backSpecial")).length+" backSpecials, "+Object.keys(seen).filter(k=>k.includes("fwdH")).length+" cmdNormals, burn:"+Object.keys(seen).filter(k=>k.includes("burned")).join(","));
console.log("FAILS",fails);
