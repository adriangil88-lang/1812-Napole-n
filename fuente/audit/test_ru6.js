var G=require('../engine.js');
var res={ok:0,joined:0,bad:0,none:0};
for(var sd=1;sd<=300;sd++){
  var S=G.newState(1,{seed:sd});
  var bag=S.leaders.bagration; if(!bag||bag.a<0){res.none++;continue;}
  var a0=bag.a; S.hand.RU=['RU6'];
  var nb=G.ADJ[a0].map(function(c){return c.to}); var n1=nb[sd%nb.length], n2=nb[(sd+1)%nb.length];
  if(G.cnt(S,n1,'FR')||G.cnt(S,n2,'FR'))continue;
  if(!G.cnt(S,n1,'RU'))G.addUnit(S,'RU','I',true,n1); S.areas[n1].depot='RU';
  if(n2!==n1&&!G.cnt(S,n2,'RU'))G.addUnit(S,'RU','I',true,n2);
  var ord={id:'T',type:'FM',side:'RU'};
  var gen=G.execMarchOrder(S,'RU',ord,a0,true), r=gen.next(), ans, steps=0, played=false, joinReq=0, dest=null;
  var before={}; G.ADJ[a0].forEach(function(c){before[c.to]=G.cnt(S,c.to,'RU')});
  while(!r.done&&steps++<50){
    var q=r.value;
    if(q.k==='playEvents'){ans=['RU6'];played=true;}
    else if(q.k==='moveForce'){
      // elegir cualquier movimiento válido con Bagration (o unirse)
      var avail=q.avail.map(function(i){return S.units[i]});
      var ld=q.join?[]:['bagration'], act=null;
      outer: for(var i=0;i<avail.length;i++){ for(var sp=2;sp>=1&&!act;sp--){
        // rutas BFS simples
        var paths=[]; (function dfs(cur,path){ if(path.length>0)paths.push(path.slice()); if(path.length>=sp)return; G.ADJ[cur].forEach(function(c){path.push(c.to);dfs(c.to,path);path.pop();}); })(q.area,[]);
        for(var p=0;p<paths.length;p++){ var t={units:[avail[i].id],leaders:ld,path:paths[p]}; if(G.checkMove(S,'RU',q.area,t,true).ok){act=t;break outer;} } } }
      if(q.join){joinReq++; if(act&&dest!=null){ /* ok */ } }
      ans=act; if(act&&!q.join)dest=act.path[act.path.length-1];
    } else ans=undefined;
    r=gen.next(ans);
  }
  if(!played){res.none++;continue;}
  if(S.turnFlags.bag6){res.bad++;console.log('flag no limpiada',sd);}
  // verificar: todas las fuerzas movidas por RU6 en dest
  var moved=Object.keys(S.units).map(function(i){return S.units[i]}).filter(function(u){return u.side==='RU'&&u.mv});
  var wrong=moved.filter(function(u){return u.a!==dest});
  if(dest!=null&&(wrong.length||!(G.D.nodes[dest].keyCity||S.areas[dest].depot==='RU'))){res.bad++;console.log('violación',sd,dest)}
  else {res.ok++; if(moved.length>1||joinReq)res.joined+=moved.length>0&&joinReq?1:0;}
}
console.log(JSON.stringify(res));
