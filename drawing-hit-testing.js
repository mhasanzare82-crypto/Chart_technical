export function createDrawingHitTester({xy,candles,chartEl,coord}) {
  function segmentDistance(p,a,b){
    const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
    const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;
    return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
  }
  function insidePolygon(p,points){
    let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[i],b=points[j];
      if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))inside=!inside;
    }
    return inside;
  }
  function objectHitDistance(object,p){
    const points=xy(object.points);
    if(!points.length||points.some(q=>q.x==null||q.y==null))return Infinity;
    const distPoint=q=>Math.hypot(p.x-q.x,p.y-q.y);
    const distLine=(a,b)=>segmentDistance(p,a,b);
    const minSegments=arr=>arr.slice(1).reduce((d,q,i)=>Math.min(d,distLine(arr[i],q)),Infinity);
    const polygonDistance=arr=>{
      if(insidePolygon(p,arr))return 0;
      return minSegments([...arr,arr[0]]);
    };
    const [a,b,c]=points, raw=object.points;
    switch(object.type){
      case "horizontal": case "fib": {
        const levels=object.type==="horizontal"?[raw[0].price]:[0,.236,.382,.5,.618,.786,1].map(v=>raw[0].price+(raw[1].price-raw[0].price)*v);
        return Math.min(...levels.map(price=>{const y=candles.priceToCoordinate(price);return y==null?Infinity:Math.abs(p.y-y);}));
      }
      case "cross": return Math.min(Math.abs(p.x-a.x),Math.abs(p.y-a.y));
      case "fibext": {
        const d=raw[1].price-raw[0].price;
        return Math.min(...[0,.618,1,1.618,2,2.618].map(v=>{const y=candles.priceToCoordinate(raw[2].price+d*v);return y==null?Infinity:Math.abs(p.y-y);}));
      }
      case "fibchannel": {
        const d=raw[2].price-raw[0].price;
        const lines=[0,.382,.5,.618,1].map(v=>[coord({time:raw[0].time,price:raw[0].price+d*v}),coord({time:raw[1].time,price:raw[1].price+d*v})]);
        return Math.min(...lines.map(pair=>pair.some(q=>q.x==null||q.y==null)?Infinity:distLine(pair[0],pair[1])));
      }
      case "trend": case "measure": case "polyline": return points.length===1?distPoint(a):minSegments(points);
      case "rectangle": case "range": {
        const shape=[a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];
        return polygonDistance(shape);
      }
      case "triangle": return polygonDistance(points);
      case "parallel": {
        const offset=raw[2].price-raw[0].price;
        const d=coord({time:raw[1].time,price:raw[1].price+offset}),e=coord({time:raw[0].time,price:raw[0].price+offset});
        return d.x==null||e.x==null?Infinity:polygonDistance([a,b,d,e]);
      }
      case "long": case "short": {
        const x0=a.x, y1=b.y, y2=c.y;
        if(p.x>=x0&&p.x<=chartEl.clientWidth&&p.y>=Math.min(a.y,y1,y2)&&p.y<=Math.max(a.y,y1,y2))return 0;
        return Math.min(distLine(a,{x:chartEl.clientWidth,y:a.y}),distLine(b,{x:chartEl.clientWidth,y:b.y}),distLine(c,{x:chartEl.clientWidth,y:c.y}));
      }
      case "text": return distPoint(a);
      default: return points.length===1?distPoint(a):minSegments(points);
    }
  }
  function findHit(p,tolerance=16){
    let hit=null,best=tolerance;
    for(const object of [...objects].reverse()){
      if(object.visible===false)continue;
      const distance=objectHitDistance(object,p);
      if(distance<best){best=distance;hit=object;}
    }
    return hit;
  }

  return {findHit,objectHitDistance};
}
