// 頭目戰報 · 浮空塔與雲海。保留原本各樓層的選取、狀態光帶與升降介面。
var buildTowerModel = (() => {
  'use strict';
// 將各層拱廊、斜屋面和黃銅細節依材質合併，保留獨立的樓層樞軸。
function buildDistricts(T,layers,step){
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
  const basalt=0x152031,slate=0x283954,tiling=0x364d6a,facade=0x566984,
        shadow=0x0c1728, stone=0x91a2b3, copper=0xaf7850, brass=0xe6af5d, trim=0xffd999;
  const colorMap=new Map();
  const getColor=c=>{
    if(!colorMap.has(c))colorMap.set(c,new T.Color(c));
    return colorMap.get(c);
  };
  const stoneMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.13,roughness:.65,flatShading:true});
  const bronzeMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.44,roughness:.31,flatShading:true});
  const litMat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  // 細石材的色差固定在模型座標，鏡頭移動時不會跟著滑動。
  stoneMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 masonry;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n masonry=position;');
    shader.fragmentShader='varying vec3 masonry;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 blockUV=vec2(atan(masonry.x,masonry.z)*23.,masonry.y*10.5);
      blockUV.x+=.5*mod(floor(blockUV.y),2.);
      float wear=fract(sin(dot(floor(blockUV),vec2(12.558,67.123)))*2773.5);
      vec2 grout=abs(fract(blockUV)-.5);
      float scaleFade=1.-smoothstep(.05,.6,fwidth(blockUV.y));
      float occlusion=.6+.4*smoothstep(.024,.16,abs(masonry.y-.43));
      diffuseColor.rgb*=occlusion*(.91+.16*wear-.19*smoothstep(.44,.5,max(grout.x,grout.y))*scaleFade);`);
  };
  litMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 stained;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stained=position;');
    shader.fragmentShader='varying vec3 stained;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float radiance=1.-min(1.,abs(stained.y-.22)*4.4);
        float amber=pow(radiance,2.);
        diffuseColor.rgb*=vec3(.79,.57,.39)+amber*vec3(1.3,.88,.77);`);
  };
  const all=layers.length;
  const radius=i=>{
    const t=i/Math.max(1,all-1);
    return 1.25+2.63*(1-t*.49-t*t*.19-t**5*.32)+.055*(4-i%5);
  };
  function batch(){
    const positions=[],colors=[],faces=[];
    function face(a,b,c,d,hex){
      const k=positions.length/3;
      positions.push(...a,...b,...c);
      faces.push(k,k+1,k+2);
      const col=getColor(hex);
      if(d){positions.push(...d);faces.push(k,k+2,k+3)}
      for(let j=0;j<(d?4:3);j++)colors.push(col.r,col.g,col.b);
    }
    function bridge(a,b,col,wrap=true){
      for(let j=0;j<a.length-(wrap?0:1);j++){
        const k=(j+1)%a.length;
        face(a[j],a[k],b[k],b[j],Array.isArray(col)?col[j%col.length]:col);
      }
    }
    function lathe(n,rows,point,cap=false){
      let prev;
      for(const [y,r,c] of rows){
        const ring=Array.from({length:n},(_,j)=>point(sin(tau*j/n)*r,y,cos(tau*j/n)*r));
        if(prev)bridge(prev,ring,c);
        prev=ring;
      }
      if(cap)for(let j=1;j<n-1;j++)face(prev[0],prev[j],prev[j+1],null,rows.at(-1)[2]);
    }
    let core;
    function seal(){core=faces.length;}
    function flush(tier,name,material){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setIndex(faces);g.computeVertexNormals();
      const m=new T.Mesh(g,material);
      m.name=name;m.userData.core=core;tier.add(m);
    }
    return {face,bridge,lathe,seal,flush};
  }
  return layers.map((layer,i)=>{
    const tier=new T.Group(),walls=batch(),metal=batch(),glass=batch(),points=[];
    tier.name='塔身 '+(i+1);tier.position.y=i*step;
    const r=radius(i), next=i===all-1?r:radius(i+1),gallery=i%5===4 && i<all-1;
    const district=Math.floor(i/5),mode=i%5;
    const sectors=r>3?48:r>2.22?36:24;
    const da=tau/sectors, capHeight=step*.98, base=gallery?.126:.082, attic=.426;
    const rAt=y=>r+(next-r)*(y-base)/(attic-base);
    const outer=r+(gallery?.36:.066);
    const material=[0x41546c,0x334862,0x586375,0x35445d,0x3e526d,0x4b607e][district%6];
    const global=(x,y,z)=>[x,y,z];
    const roofColor=[0x324b66,0x294361,0x485574,0x293d57,0x2d4763,0x3a5575][district%6];
    const seed=n=>{const v=sin(n*213.412+i*116.37+.921)*36189.71;return v-Math.floor(v)};
    walls.lathe(sectors,[[0,r-.075],[.018,outer-.03,shadow],[.038,outer,slate],[base-.012,outer,facade],
      [base,outer-.022,stone],[base,r,tiling],[attic,next,material],[.449,next+.066,shadow],
      [.468,next+.077,slate],[capHeight,next-.008,roofColor],[capHeight,next*.05,basalt]],global,true);
    metal.lathe(sectors,[[.454,next+.068],[.47,next+.08,mode===1||mode===4?brass:copper]],global);
    const axis=(a,R=0)=>(x,y,z)=>[cos(a)*x+sin(a)*(z+R),y,cos(a)*(z+R)-sin(a)*x];
    const relief=(a,rad,y,hr,wr,x=0)=>{
      const loc=axis(a,rad);
      const peak=loc(x,y,.039), p=[loc(x,y-hr,0),loc(x+wr,y,0),loc(x,y+hr,0),loc(x-wr,y,0)];
      for(let k=0;k<4;k++)metal.face(p[k],p[(k+1)%4],peak,null,k<2?brass:copper);
    };
    // 門廊為內縮窗面、內弧、石雕拱券、黃銅窗芯四層；斜牆各點依高度取半徑。
    for(let j=0;j<sectors;j++){
      const a=(j+.5)*da, P=axis(a);
      const h=attic-base-.03, bottom=base+.014;
      const bay=(x,y,z=0)=>P(x,y,rAt(y)*cos(da*.5)+z);
      const u=Math.min((r+next)*.5*sin(da*.5)*.62,mode===0?.139:.122);
      const outline=(w,low,high,z)=>{
        const lift=high-(mode===1?.088:.126);
        return [bay(-w,low,z),bay(w,low,z),bay(w,lift,z),bay(w*.72,high-.055,z),bay(0,high,z),bay(-w*.72,high-.055,z),bay(-w,lift,z)];
      };
      const accent=(j+district*3)%6===0;
      const face=outline(u,bottom,bottom+h,.029);
      const rim=outline(u*.83,bottom+.021,bottom+h-.028,.036);
      const inset=outline(u*.68,bottom+.029,bottom+h-.048,.009);
      walls.bridge(face,rim,accent?[copper,facade,brass,stone,brass,facade,tiling]:[tiling,facade,stone,facade,stone,facade,tiling]);
      walls.bridge(rim,inset,[slate,basalt,shadow,shadow,shadow,basalt,slate]);
      const on=layer.state !== 'none' && seed(j*2)>.27;
      const glassColor=on?(seed(j+.5)>.43?0xffd384:seed(j+7)>.24?0xf79e43:0xffedb7):0x111e33;
      for(let k=1;k<6;k++)glass.face(inset[0],inset[k],inset[k+1],null,glassColor);
      if(on)points.push(...bay(0,bottom+h*.43,.045));
      function bar(left,b,right,t,c){
        walls.face(bay(left,b,.019),bay(right,b,.019),bay(right,t,.019),bay(left,t,.019),c);
      }
      bar(-.009,bottom+.025,.009,bottom+h-.051,basalt);
      bar(-u*.63,bottom+h*.55,u*.63,bottom+h*.55+.016,shadow);
      if(mode===2||accent)bar(-u*.67,bottom+h*.27,u*.67,bottom+h*.27+.014,copper);
      if(j%2===0||gallery){
        const C=axis(j*da);
        const cut=(y,reach,width)=>{
          const z=rAt(y);
          return [C(-width,y,z-.033), C(-width*.8,y,z+reach-.021),C(-width*.56,y,z+reach),
            C(width*.56,y,z+reach),C(width*.8,y,z+reach-.021),C(width,y,z-.033)];
        };
        const row1=cut(base,.104,.059),row2=cut(base+.076,.093,.051),
              row3=cut(.374,.081,.034),row4=cut(.413,.106,.066),row5=cut(.444,.074,.055);
        walls.bridge(row1,row2,[basalt,facade,tiling,facade,slate],false);
        walls.bridge(row2,row3,[slate,stone,facade,stone,slate],false);
        metal.bridge(row3,row4,accent?brass:copper,false);
        walls.bridge(row4,row5,[basalt,slate,facade,tiling,slate],false);
      }
      if(gallery){
        const post=axis(j*da,outer-.045);
        walls.lathe(4,[[base,.031],[.211,.022,slate],[.247,.033,facade]],post,true);
        if(j%3===0){
          metal.lathe(5,[[.24,.034],[.27,.041,copper],[.299,.013,trim]],post,true);
          points.push(...post(0,.287,.02));
        }
      }
    }
    // 保留樓板本體的索引範圍，在戰場打開時收起穿越樓層的尖塔與長廳。
    walls.seal(); metal.seal(); glass.seal();
    // 六座外挑觀景台。收分的拱肋跨過外牆，在碼頭層上展開為一圈環廊。
    if(gallery){
      metal.lathe(sectors,[[.219,outer-.052],[.243,outer-.032,brass],[.244,outer-.073,trim]],global);
      const count=district<3?8:6;
      for(let j=0;j<count;j++){
        const a=j*tau/count+(district%2?.24:0), P=axis(a),front=outer+.063;
        const shelf=(y,z,x)=>[P(-x,y,r-.12),P(-x,y,z-.082),P(-x*.68,y,z),P(x*.68,y,z),P(x,y,z-.082),P(x,y,r-.12)];
        const b0=shelf(.018,r+.085,.096), b1=shelf(.21,front,.198), b2=shelf(.273,front,.198), b3=shelf(.315,front-.028,.184);
        walls.bridge(b0,b1,[basalt,slate,tiling,slate,basalt],false);
        metal.bridge(b1,b2,[copper,copper,brass,copper,copper],false);
        walls.bridge(b2,b3,stone,false);
        walls.face(b3[0],b3[1],b3[4],b3[5],slate);
        walls.face(b3[1],b3[2],b3[3],b3[4],facade);
        relief(a,front+.004,.244,.075,.055);
        const R=axis(a,outer-.095);
        walls.lathe(8,[[.276,.136],[.387,.145,facade],[.405,.128,tiling],[.62,.115,basalt],[.639,.144,facade],
          [.646,.145,copper],[.695,.115,roofColor],[.752,.081,tiling],[.96,.014,roofColor]],R);
        metal.lathe(8,[[.938,.017],[.982,.026,brass],[1.079,.002,trim]],R);
        for(let k=-1;k<=1;k++){
          const W=axis(a+k*.785),point=(x,y,z)=>{
            const q=W(x,y,z);
            return [q[0]+sin(a)*(outer-.095),y,q[2]+cos(a)*(outer-.095)];
          };
          glass.face(point(-.022,.43,.12),point(.022,.43,.12),point(.022,.556,.12),point(-.022,.556,.12),0xffc065);
          glass.face(point(-.022,.555,.12),point(.022,.555,.12),point(0,.591,.12),null,0xffecbb);
        }
      }
    }
    // 立體長扶壁與塔徽。各區方位錯開，旋轉時可見不同退台與外輪廓。
    const ribs=district<3?8:6;
    for(let j=0;j<ribs;j++){
      const a=tau*j/ribs+(district%2?.24:0),P=axis(a);
      const run=(y,z,x)=>[P(-x,y,z-.108),P(-x*.8,y,z-.022),P(-x*.59,y,z),
        P(x*.59,y,z),P(x*.8,y,z-.022),P(x,y,z-.108)];
      const z0=r+.165,z1=next+.165,wide=.092;
      const p0=run(.003,z0,wide), p1=run(.096,z0+.015,wide+.02),p2=run(.396,z1,wide-.014),p3=run(.493,z1+.017,wide+.02),p4=run(.529,z1,wide);
      walls.bridge(p0,p1,[basalt,slate,tiling,slate,basalt],false);
      walls.bridge(p1,p2,[slate,stone,facade,stone,slate],false);
      metal.bridge(p2,p3,[shadow,copper,brass,copper,shadow],false);
      walls.bridge(p3,p4,facade,false);
      walls.face(p4[0],p4[1],p4[4],p4[5],slate);
      walls.face(p4[1],p4[2],p4[3],p4[4],stone);
      if(!gallery)relief(a,(z0+z1)/2+.018,.257,.10,.045);
    }
    // 每五層的承重環向外伸展，雙拱肋在外側鐘塔匯合。
    if(gallery){
      const count=district<3?8:6;
      for(let j=0;j<count;j++){
        const a=j*tau/count+(district%2?.24:0)+Math.PI/count, P=axis(a);
        const rr=outer+.075;
        function arch(y0,drop,thickness,dx,c){
          let prev;
          for(let k=0;k<=12;k++){
            const t=k/12, sn=sin(t*Math.PI/2), cs=cos(t*Math.PI/2);
            const front=r-.12+sn*(rr-r+.12), h=y0-drop*(1-cs);
            const half=thickness*(1+.58*Math.abs(t-.5));
            const v=[P(dx-half,h+half*cs,front+half*sn),P(dx+half,h+half*cs,front+half*sn),
                     P(dx+half,h-half*cs,front-half*sn),P(dx-half,h-half*cs,front-half*sn)];
            if(prev)walls.bridge(v,prev,c);
            prev=v;
          }
        }
        for(const dir of [-1,1]){
          arch(-.087,.79,.045,dir*.069,[facade,tiling,shadow,slate]);
          arch(-.24,.57,.016,dir*.069,copper);
        }
        const R=axis(a,rr), H=district%2?.98:1.29;
        walls.lathe(8,[[-1.27,.009],[-.89,.095,slate],[-.805,.143,facade],[-.738,.12,tiling],
          [-.26,.105,slate],[-.079,.163,facade],[.042,.187,tiling],[.107,.199,stone],
          [.17,.174,slate],[.25,.145,tiling],[H*.48,.124,facade],[H*.52,.156,basalt],
          [H*.55,.174,tiling],[H*.62,.141,slate],[H*.76,.086,roofColor],[H,.014,roofColor]],R);
        metal.lathe(8,[[-.824,.144],[-.782,.144,brass]],R);
        metal.lathe(8,[[.069,.207],[.113,.206,brass]],R);
        metal.lathe(8,[[H*.527,.171],[H*.56,.177,brass]],R);
        metal.lathe(6,[[H*.94,.028],[H,.043,copper],[H+.04,.037,trim],[H+.229,.002,brass]],R);
        for(let k=0;k<8;k++){
          const u=tau*k/8, along=(x,y,z)=>R(x*cos(u)+z*sin(u),y,z*cos(u)-x*sin(u));
          const w=.033,h=H*.46;
          const M=(x,y)=>along(x,y,.145-.035*(y-.25));
          glass.face(M(-w,.26),M(w,.26),M(w,h-.06),M(-w,h-.06),0xffbf6b);
          glass.face(M(-w,h-.06),M(w,h-.06),M(0,h),null,0xffe3a1);
          metal.face(along(-.006,H*.553,.18),along(.006,H*.553,.18),along(0,H,.017),null,brass);
        }
        relief(a,rr+.133,-.422,.172,.061);
        points.push(...R(0,.358,.17));
        // 外環與內牆的實心連橋和扶手。
        for(const side of [-1,1]){
          const x=side*.09;
          walls.face(P(x,-.02,r-.055),P(x,-.02,rr),P(x,.104,rr),P(x,.104,r-.055),facade);
          metal.face(P(x,.094,r-.055),P(x,.094,rr),P(x,.128,rr),P(x,.128,r-.055),brass);
        }
        walls.face(P(-.09,.106,r-.055),P(-.09,.106,rr),P(.09,.106,rr),P(.09,.106,r-.055),tiling);
      }
    }

    // 三層一組的禮拜堂和日輪廳。正面以銅拱接住上方環廊，側面則以鐘樓
    // 和窗龕打破圓筒外輪廓。避開空港星盤，並從外挑的鐘塔間留出視線。
    if(mode===1 && district>0 && i+2<all) {
      const layout=[
        [],
        [.20,1.72,3.32,4.88],
        [.015,1.572,3.16,4.725],
        [.25,2.33,4.43],
        [.02,2.083,4.19],
        [.238,3.38]
      ][Math.min(5,district)];
      const size=[0,1,.93,.97,.84,.74][Math.min(5,district)];
      function hall(angle,n) {
        const center=axis(angle);
        const W=.588*size*(n===0?1:.93);
        const H=step*(district===5?2.37:2.69);
        const round=(district+n)%2!==0;
        const slope=(radius(i+2)-r)*.85;
        const D=r+.224;
        // 寬度已計入塔身的水平縮放；每座拱廳另外加深門楣與基腳。
        const p=(x,y,z=0)=>center(W*x,.075+H*y,D+slope*y+z);
        const crown=(k,u,foot,z)=>{
          const out=[p(u,foot,z)];
          for(let j=0;j<=k;j++){
            const a=Math.PI*j/k;
            const high=round ? sin(a) : sin(a)*(1-.20*Math.abs(cos(a)));
            out.push(p(u*cos(a),.375+u*.591*high,z));
          }
          out.push(p(-u,foot,z));
          return out;
        };
        function fill(batch,ring,c) {
          for(let k=1;k<ring.length-1;k++)batch.face(ring[0],ring[k],ring[k+1],null,c);
        }
        // 門廊外端實體收邊往後埋入牆體，日輪廳上緣有間隔明暗的拱石。
        const courses=[
          [1,.012,-.574,slate,walls],[1,.012,.018,slate,walls],
          [.96,.012,.079,stone,walls],[.914,.012,.086,brass,metal],
          [.876,.012,.044,copper,metal],[.814,.012,.062,[facade,tiling,facade,slate],walls],
          [.787,.012,.097,trim,metal],[.757,.012,.094,brass,metal],
          [.731,.012,.071,slate,walls],[.707,.012,.073,0xffcf68,glass],
          [.668,.012,.004,shadow,walls]
        ];
        let prev;
        for(const [u,foot,z,col,b] of courses){
          const arc=crown(16,u,foot,z);
          if(prev)b.bridge(prev,arc,col,false);
          prev=arc;
        }
        fill(walls,prev,shadow);
        // 門前鑲黃銅的折角露臺與兩層石砌基座。
        const balcony=(h,w,z)=>[
          p(-w,h,-.46),p(-w,h,z-.14),p(-w*.77,h,z),p(w*.77,h,z),p(w,h,z-.14),p(w,h,-.46)
        ];
        const ledge=[[-.148,.68,-.018],[-.034,1.11,.209,slate,walls],
          [.001,1.16,.218,copper,metal],[.021,1.16,.224,brass,metal],[.048,1.105,.213,stone,walls]];
        let last;
        for(const [y,w,z,c,b] of ledge) {
          const row=balcony(y,w,z);
          if(last)b.bridge(last,row,c,false);
          last=row;
        }
        fill(walls,last,tiling);

        // 圓窗或玫瑰窗，不同區域交替使用 8 瓣和 12 瓣，留出外圈陰影。
        const centerY=round?.518:.486;
        const lens=round?.316:.271;
        const rose=(a,q,z)=>p(cos(a)*q*lens,centerY+sin(a)*q*lens*.62,z);
        const ring=(q,z)=>Array.from({length:24},(_,k)=>rose(tau*k/24,q,z));
        const ring1=ring(1.18,.039),ring2=ring(1.065,.079),ring3=ring(.937,.065);
        walls.bridge(ring1,ring2,facade);
        metal.bridge(ring2,ring3,brass);
        fill(walls,ring3,0x12233d);
        const petals=round?12:8;
        for(let j=0;j<petals;j++) {
          const a=tau*j/petals;
          const b=Math.PI/petals;
          const c=round ? (j%3===0?0xffffc4:0xffbc54) : (j%2?0x81edff:0xffdd88);
          const edge=rose(a,.913,.084), center=rose(a,.223,.068);
          const left=rose(a-.844*b,.586,.078),right=rose(a+.844*b,.586,.078);
          glass.face(center,left,edge,right,c);
          metal.face(rose(a+b,.186,.077),rose(a+b,.92,.089),rose(a+b*1.115,.92,.089),null,copper);
        }
        metal.bridge(ring(.241,.079),ring(.155,.119),trim);
        fill(glass,ring(.155,.119),0xfff3bb);
        points.push(...p(0,centerY,.127));
        // 三聯拱廊後方的雙扇彩色玻璃。
        for(let j=-1;j<=1;j++) {
          const dx=j*.407, ht=j===0?.297:.245;
          const light=(w,dy,z)=>{
            const apex=ht-dy;
            return [p(dx-w,.051,z),p(dx+w,.051,z),p(dx+w,apex-.093,z),
              p(dx+w*.68,apex-.029,z),p(dx,apex,z),
              p(dx-w*.68,apex-.029,z),p(dx-w,apex-.093,z)];
          };
          const outer=light(.183,0,.031),inner=light(.14,.028,.054);
          walls.bridge(outer,inner,stone);
          fill(glass,inner,j===0?0xffec95:0xffb756);
          metal.face(p(dx-.014,.052,.059),p(dx+.014,.052,.059),p(dx+.014,ht-.046,.059),p(dx-.014,ht-.046,.059),copper);
          walls.face(p(dx-.141,.111,.059),p(dx+.141,.111,.059),p(dx+.141,.123,.059),p(dx-.141,.123,.059),basalt);
          points.push(...p(dx,.162,.076));
        }
        // 拱心石、燈芯與兩側支柱。
        for(let j=1;j<12;j++){
          const a=Math.PI*j/12;
          const y=.375+.499*sin(a)*(round?1:1-.2*Math.abs(cos(a)));
          const x=.846*cos(a);
          glass.face(p(x-.022,y,.076),p(x,y-.022,.076),p(x+.022,y,.076),p(x,y+.022,.076),0xffdf8c);
        }
        const diamond=(x,y,z,w,h)=>{
          const q=[p(x,y-h,z),p(x+w,y,z),p(x,y+h,z),p(x-w,y,z)];
          for(let k=0;k<4;k++)metal.face(q[k],q[(k+1)%4],p(x,y,z+.043),null,k===0?trim:k<2?brass:copper);
        };
        diamond(0,.926,.1,.091,.095);
        for(const side of [-1,1]){
          // 成對的六角柱從露臺延伸至拱肩。隨高度退台，避免伸入上一個樓層。
          const x=side*.989;
          const pier=(u,v,z)=>p(x+u/W,v,.076+z);
          walls.lathe(6,[[.011,.103],[.112,.099,tiling],[.136,.084,stone],
            [.436,.057,facade],[.474,.084,stone],[.506,.073,slate]],pier,true);
          metal.lathe(6,[[.111,.105],[.138,.095,brass]],pier);
          metal.lathe(6,[[.434,.069],[.466,.088,brass]],pier);
          const spire=district%2===0?.964:.798;
          walls.lathe(6,[[.508,.073],[.56,.093,roofColor],[spire-.091,.013,tiling]],pier);
          metal.lathe(5,[[spire-.109,.019],[spire-.078,.025,brass],[spire,.003,trim]],pier);
          diamond(x,.255,.16,.046,.072);
          // 斜向的飛扶壁由側塔回扣拱肩，深色底座保留鏡頭斜看的厚度。
          const rib=(x,y,z,w)=>[p(x-w,y,z-.13),p(x-w,y,z),p(x+w,y,z),p(x+w,y,z-.13)];
          walls.bridge(rib(side*.987,.497,.1,.079),rib(side*.621,.768,.067,.036),[slate,facade,slate,basalt]);
          metal.face(p(side*.947,.53,.111),p(side*1.021,.539,.111),p(side*.652,.777,.081),p(side*.609,.766,.081),brass);
        }
      }
      layout.forEach(hall);
    }
    walls.flush(tier,'尖拱窗與飛扶壁',stoneMat);
    metal.flush(tier,'黃銅鑲邊與塔徽',bronzeMat);
    glass.flush(tier,'琥珀花窗',litMat);
    const rim=new T.Mesh(new T.CylinderGeometry(1,1,1,sectors,1,true),new T.MeshBasicMaterial({color:brass,side:T.DoubleSide}));
    rim.name='環廊金邊';rim.scale.set(outer+.001,.022,outer+.001);rim.position.y=.052;tier.add(rim);
    const pick=new T.Mesh(new T.CylinderGeometry(next+.14,outer+.12,step,32),new T.MeshBasicMaterial({visible:false}));
    pick.name='樓層選取區';pick.position.y=step/2;tier.add(pick);
    return {group:tier,rim,pick,radius:r,windowPoints:points};
  });
}

function makeCity(THREE, opts) {
  'use strict';

  const group = new THREE.Group();
  const base = new THREE.Group();
  const floors = [];
  const n = opts.floors.length;
  const step = opts.step;
  const thickness = step * 0.89;
  const tau = 2 * Math.PI;

  const shadow = 0x1a2034, iron = 0x39425e, steel = 0x556582, edge = 0x8593ab;
  const bronze = 0x9b714b, gold = 0xe4b966, slate = 0x4a536b;
  const lit = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  const palette = new Map();

  // 窗燈與懸岩各用獨立的序列，調整層數不會改變岩盤。
  function sequence(seed) {
    return function () {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // 以正 Z 軸為零度，沿切線向右偏移 x。牆面、扶壁與棧橋共用此座標系。
  function polar(angle, radius, y, x = 0) {
    const s = Math.sin(angle), c = Math.cos(angle);
    return [radius * s + x * c, y, radius * c - x * s];
  }

  // 將同一部件的各色切面合成一份幾何，保留每個三角形的獨立法線。
  function batch() {
    const positions = [], colors = [];

    function triangle(a, b, c, hex) {
      positions.push(...a, ...b, ...c);
      if (hex === undefined) return;
      if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex));
      const v = palette.get(hex);
      for (let i = 0; i < 3; i++) colors.push(v.r, v.g, v.b);
    }

    function quad(a, b, c, d, hex) {
      triangle(a, b, c, hex);
      triangle(a, c, d, hex);
    }

    function cap(points, hex, bottom = false) {
      for (let i = 1; i < points.length - 1; i++) {
        if (bottom) triangle(points[0], points[i + 1], points[i], hex);
        else triangle(points[0], points[i], points[i + 1], hex);
      }
    }

    function join(lower, upper, hex) {
      for (let i = 0; i < lower.length; i++) {
        const j = (i + 1) % lower.length;
        quad(lower[i], lower[j], upper[j], upper[i], Array.isArray(hex) ? hex[i] : hex);
      }
    }

    // 旋轉剖面的各列依次為高度、半徑、與前一列之間的面色。
    function turn(sides, rows, offset = 0) {
      let ring;
      for (const [y, radius, color] of rows) {
        const next = Array.from({ length: sides }, (_, i) =>
          polar(offset + i * tau / sides, radius, y));
        if (ring) join(ring, next, color);
        else if (color !== undefined) cap(next, color, true);
        ring = next;
      }
      return ring;
    }

    // 削去外側兩角的支柱。每列指定高度、外緣、半寬及面色。
    function pier(angle, back, rows, shift = 0) {
      let last;
      for (const [y, front, width, color] of rows) {
        const cut = Math.min(width * 0.36, (front - back) * 0.45);
        const p = (r, x) => polar(angle, r, y, x + shift);
        const next = [
          p(front, cut - width), p(front, width - cut),
          p(front - cut, width), p(back, width),
          p(back, -width), p(front - cut, -width)
        ];
        if (last) join(last, next, color);
        else cap(next, color, true);
        last = next;
      }
      cap(last, rows[rows.length - 1][3]);
    }

    // 菱形銅飾的中央凸起，四面可分別接光。
    function boss(angle, front, y, w, h, rise, slope = 0) {
      const tip = polar(angle, front + rise, y);
      const corners = [polar(angle, front - slope * h, y - h), polar(angle, front, y, w),
        polar(angle, front + slope * h, y + h), polar(angle, front, y, -w)];
      for (let i = 0; i < 4; i++) {
        triangle(corners[i], corners[(i + 1) % 4], tip, i < 2 ? bronze : gold);
      }
    }

    function finish() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      if (colors.length) {
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
      }
      return geometry;
    }

    return { triangle, quad, cap, join, turn, pier, boss, finish };
  }

  function add(parent, name, geometry, material, radius = 1, height = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.scale.set(radius, height, radius);
    parent.add(mesh);
    return mesh;
  }

  group.name='浮空城';
  floors.push(...buildDistricts(THREE,opts.floors,step));
  for(const tier of floors)group.add(tier.group);

  function makeDeck() {
    const b = batch();
    // 下層露台的內側退至懸岩上方，在主碼頭下留出一圈有遮蔭的步道。
    const center = b.turn(48, [
      [-2.36, 4.69, shadow], [-2.22, 5.03, iron], [-2.13, 5.29, slate],
      [-2.058, 5.31, bronze], [-1.96, 5.62, shadow], [-1.86, 5.62, steel],
      [-1.825, 5.69, bronze], [-1.751, 5.69, 0xb49369], [-1.71, 5.62, edge],
      [-1.71, 4.94, slate], [-1.65, 4.88, steel], [-1.32, 4.88, shadow],
      [-1.26, 5.32, iron], [-1.15, 5.87, shadow], [-0.918, 5.87, iron],
      [-0.872, 6, bronze], [-0.784, 6, steel], [-0.717, 5.92, edge],
      [-0.717, 5.74, slate], [-0.762, 5.69, shadow], [-0.762, 5.02, iron],
      [-0.762, 4.96, bronze], [-0.762, 4.61, slate], [-0.53, 4.39, shadow],
      [-0.46, 4.39, bronze], [-0.46, 4.17, steel], [-0.25, 4.02, iron],
      [-0.193, 4.09, steel], [-0.104, 4.09, bronze], [-0.025, 3.94, edge]
    ], -Math.PI / 48);
    b.cap(center, slate);

    for (let i = 0; i < 16; i++) {
      const a = i * tau / 16;
      if (i % 4 === 0) {
        // 棧橋的承重斜撐從下層露台向外伸出，兩側立柱夾住護欄。
        b.pier(a, 4.35, [
          [-2.53, 5.01, 0.24, shadow], [-1.77, 5.96, 0.33, iron],
          [-0.87, 7.46, 0.49, slate], [-0.72, 7.46, 0.49, shadow]
        ]);
        b.pier(a, 3.92, [
          [-0.8, 7.68, 0.64, shadow], [-0.685, 7.78, 0.64, bronze],
          [-0.437, 7.78, 0.64, iron], [-0.367, 7.698, 0.57, steel]
        ]);
        for (const side of [-1, 1]) {
          b.pier(a, 4.03, [
            [-0.392, 7.49, 0.087, shadow], [-0.243, 7.49, 0.087, slate],
            [-0.19, 7.46, 0.072, bronze]
          ], side * 0.51);
          for (const r of [4.62, 6.08, 7.53]) {
            b.pier(a, r - 0.22, [
              [-0.49, r + 0.04, 0.118, iron], [-0.121, r + 0.04, 0.118, steel],
              [-0.065, r, 0.079, gold]
            ], side * 0.51);
          }
        }
        continue;
      }

      // 繫泊塔分成上下兩段，收窄的支柱穿過下層步道，扣住岩盤。
      const tall = i % 2 === 1;
      const y = tall ? -0.04 : -0.243;
      b.pier(a, 4.68, [
        [tall ? -2.91 : -2.48, 5.01, 0.118, shadow],
        [-2.076, 5.68, 0.24, iron], [-1.88, 5.775, 0.291, steel],
        [-1.78, 5.775, 0.291, bronze], [-1.65, 5.53, 0.185, slate],
        [-1.38, 5.53, 0.185, iron], [-1.19, 5.98, 0.34, slate]
      ]);
      b.pier(a, tall ? 4.835 : 5.146, [
        [-1.39, 5.949, 0.306, shadow], [-1.267, 6.116, 0.401, bronze],
        [-0.836, 6.116, 0.401, steel], [-0.711, 6.182, 0.445, iron],
        [-0.638, 6.182, 0.445, edge], [y - 0.16, 5.939, 0.31, iron],
        [y - 0.084, 5.939, 0.31, gold], [y, 5.825, 0.222, steel]
      ]);
      b.boss(a, 6.116, -1.051, 0.137, 0.212, 0.126);
    }
    return b.finish();
  }

  function makeRock() {
    const rand = sequence(7193);
    const b = batch();
    const rockColors = [0x303950, 0x434961, 0x3a4055, 0x535970, 0x272d41, 0x606378];
    const shade = () => rockColors[Math.floor(rand() * rockColors.length)];

    // 每束岩柱的肩部、斷裂處與尖端略有錯位，外圈往中心內傾。
    function shard(x, z, radius, tipY, sides) {
      const drift = Math.min(radius, 0.93);
      const dx = (rand() - 0.5) * drift - x * 0.102;
      const dz = (rand() - 0.5) * drift - z * 0.102;
      const tip = [x + dx, tipY, z + dz];
      const phase = rand() * tau;
      function section(t, scale) {
        return Array.from({ length: sides }, (_, i) => {
          const angle = phase + (i + rand() * 0.35) * tau / sides;
          const depth = t * (0.86 + rand() * 0.28);
          const r = radius * scale * (0.8 + rand() * 0.32);
          return [x + dx * depth + Math.sin(angle) * r,
            -1.9 + (tipY + 1.9) * depth, z + dz * depth + Math.cos(angle) * r];
        });
      }
      const root = section(0, 1);
      const shoulder = section(0.27 + rand() * 0.14, 0.83 + rand() * 0.17);
      const end = section(0.65 + rand() * 0.12, 0.27 + rand() * 0.25);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        b.quad(shoulder[i], shoulder[j], root[j], root[i], shade());
        b.triangle(end[i], end[j], shoulder[j], shade());
        b.triangle(end[i], shoulder[j], shoulder[i], shade());
        b.triangle(tip, end[j], end[i], shade());
      }
    }

    // 根部埋入下層碼頭。主岩錐最深，外側三圈的長度及粗細逐圈遞減。
    shard(0, 0, 3.78, -8.5, 19);
    function belt(count, distance, width, depth, spread, sides) {
      for (let i = 0; i < count; i++) {
        const a = (i + rand() * 0.58) * tau / count;
        const r = distance + (rand() - 0.5) * 0.34;
        shard(r * Math.sin(a), r * Math.cos(a), width * (0.62 + rand() * 0.38),
          -depth - rand() * spread, sides);
      }
    }
    belt(11, 1.86, 1.55, 6.23, 1.85, 8);
    belt(21, 3.08, 1.27, 4.53, 2.17, 7);
    belt(36, 4.21, 0.945, 3.26, 2.05, 6);
    return b.finish();
  }

  base.name = '空港與懸岩';
  group.add(base);
  add(base, '環形碼頭', makeDeck(), lit);
  add(base, '懸岩', makeRock(), lit);
  return { group, floors, base, height: (n - 1) * step + thickness };
}

/* 港城與岩心。基座的四座棧橋各自延伸出一道門，正南門為主鐘樓。 */
function buildHarbor(T, model) {
  'use strict';
  const harbor = new T.Group();
  harbor.name = '浮空下城';
  model.base.add(harbor);
  const pi=Math.PI, tau=2*pi, sn=Math.sin, cs=Math.cos;
  let seed=312572;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const scale=(a,m)=>a.map(n=>n*m);
  const add=(a,b)=>a.map((n,i)=>n+b[i]);
  const sub=(a,b)=>a.map((n,i)=>n-b[i]);
  const lerp=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const unit=a=>scale(a,1/(Math.hypot(...a)||1));
  const array=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  // 牆面以深藍石材、板岩頂和有銅綠的金屬為主，暖色只用在凸出的飾條和燈芯。
  const voidC=0x090f1d, shade=0x131d32, dark=0x263047, wall=0x445271, ash=0x63718e, edge=0x8898ac;
  const roof=0x1c3652, tile=0x385574, copper=0x805239, bronze=0xb07c45, brass=0xe7b66c, tip=0xffde92;
  const blue=0x234381, azure=0x5dd9fc;
  const fire=0xffb858, core=0xffeca7, ember=0xf68128;
  // 各材質僅各一個網格。相同材質的鋪面與壁柱烘焙進頂點色。
  const make=()=>({xyz:[],rgb:[]});
  const masonry=make(), metal=make(), light=make(), shards=make(), orrery=make();
  const palette=new Map();
  const col=hex=>{
    if (!palette.has(hex)) palette.set(hex,new T.Color(hex).toArray());
    return palette.get(hex);
  };
  const tri=(a,b,c,h,mat=masonry,h2=h,h3=h)=>{
    mat.xyz.push(...a,...b,...c);
    mat.rgb.push(...col(h),...col(h2),...col(h3));
  };
  const quad=(a,b,c,d,h,m,h2=h)=>{
    tri(a,b,c,h,m,h,h2); tri(c,d,a,h2,m,h2,h);
  };
  const stitch=(a,b,c,m,loop=true)=>{
    const n=a.length;
    for(let i=0;i<n-Number(!loop);i++){
      const j=(i+1)%n;
      quad(a[i],a[j],b[j],b[i],Array.isArray(c)?c[i%c.length]:c,m);
    }
  };
  const cap=(arr,c,m)=>{
    for(let i=1;i<arr.length-1;i++) tri(arr[0],arr[i],arr[i+1],c,m);
  };
  // 建築群以切向為水平，局部 +Z 永遠朝向城外。
  let s=0,co=1;
  const face=a=>{s=sn(a); co=cs(a)};
  const at=(x,y,z)=>[co*x+s*z,y,co*z-s*x];
  const disk=(x,y,z,r,n,start=0)=>array(n,k=>at(x+r*sn(start+k*tau/n),y,z+r*cs(start+k*tau/n)));
  function turn(x,z,n,rows,base=0) {
    let prev;
    for (const [y,r,c,m] of rows) {
      const ring=disk(x,y,z,r,n,base);
      if(prev) {
        if(r===0) {
          for(let i=0;i<n;i++)tri(prev[i],prev[(i+1)%n],ring[0],Array.isArray(c)?c[i%c.length]:c,m);
        }else stitch(prev,ring,c,m);
      }
      prev=ring;
    }
  }
  function rect(x,y,z,w,h,c,m) {
    quad(at(x-w/2,y,z),at(x+w/2,y,z),at(x+w/2,y+h,z),at(x-w/2,y+h,z),c,m);
  }
  function block(x,y,z,w,h,d,c,m,top=c) {
    const lv=yy=>[at(x-w/2,yy,z+d/2),at(x+w/2,yy,z+d/2),at(x+w/2,yy,z-d/2),at(x-w/2,yy,z-d/2)];
    const a=lv(y),b=lv(y+h);
    stitch(a,b,c,m); cap(b,top,m);
  }
  function tube(a,b,r,t,c,m,n=5) {
    const axis=unit(sub(b,a));
    const u=unit(cross(axis,Math.abs(axis[1])>.92?[1,0,0]:[0,1,0]));
    const v=cross(axis,u);
    const ring=(p,w)=>array(n,i=>add(p,add(scale(u,cs(i*tau/n)*w),scale(v,sn(i*tau/n)*w))));
    const aa=ring(a,r),bb=ring(b,t);
    if(t) stitch(aa,bb,c,m);
    else for(let k=0;k<n;k++)tri(aa[k],aa[(k+1)%n],b,c,m);
  }
  const glowXYZ=[], glowParams=[];
  function glow(p,size,power=.7,hue=0){
    glowXYZ.push(...p);glowParams.push(size,power,hue,random()*tau);
  }
  // 柳葉拱的兩條弧分別從立柱頂端切入，尖頂處形成稜線。
  function arch(x,y,z,w,h,steps=4) {
    const k=y+h-w*.83, r=w*.94, sweep=Math.acos((r-w*.5)/r);
    const arc=array(steps+1,i=>[x-w*.5+r-r*cs(sweep*i/steps),k+r*sn(sweep*i/steps)]);
    arc.unshift([x-w*.5,y]);
    return [...arc,...arc.slice(0,-1).reverse().map(([u,v])=>[x+x-u,v])].map(([u,v])=>at(u,v,z));
  }
  function windowBay(x,y,z,w,h,lit,ornate=false) {
    const inner=arch(x,y,z+.007,w*.77,h*.9,2);
    const mid=arch(x,y,z+.018,w*.82,h*.93,2);
    const upper=arch(x,y,z+.015,w,h,2);
    cap(inner,lit||voidC,lit?light:masonry);
    stitch(inner,mid,shade,masonry,false);
    stitch(mid,upper,ornate?bronze:ash,ornate?metal:masonry,false);
    if (ornate) {
      rect(x,y,z+.024,.013,h*.88,dark);
      rect(x,y+h*.52,z+.024,w*.81,.014,bronze,metal);
    }
    if(lit) glow(at(x,y+h*.53,z+.04),w*3,.52);
  }
  function medallion(x,y,z,w,h) {
    const rim=[at(x-w,y,z),at(x,y-h,z),at(x+w,y,z),at(x,y+h,z)];
    const center=at(x,y,z+w*.61);
    for(let i=0;i<4;i++)tri(rim[i],rim[(i+1)%4],center,[bronze,copper,tip,brass][i],metal);
  }
  function spire(x,y,z,r,h,rich=false) {
    const sides=rich?8:6;
    const pulse=rich?.88:1;
    const start=pi/sides;
    const path=[
      [0,1.19,dark],[.035,1.17,bronze,metal],[.09,.87,[roof,tile]],
      [.32,.57,[roof,tile]],[.36,.61,bronze,metal],[.39,.54,brass,metal],
      [.72,.18,[tile,roof]],[.78,.14,bronze,metal],[.81,.20,brass,metal],[.85,.095,copper,metal],[1,0,tip,metal]
    ];
    turn(x,z,sides,path.map(([v,u,c,m])=>[y+h*v,r*u*pulse,c,m]),start);
    if (rich) {
      for(let i=0;i<sides;i++){
        const phi=i*tau/sides+start;
        const p=(u,v)=>at(x+r*u*pulse*sn(phi),y+h*v,z+r*u*pulse*cs(phi));
        tube(p(1.13,.036),p(.58,.32),.012,.008,bronze,metal,3);
        tube(p(.58,.32),p(.18,.73),.009,.005,brass,metal,3);
      }
      glow(at(x,y+.82*h,z),r*.59,.8);
    }
  }
  // 環城鐘塔。朝外窗面採八角切面，尖塔邊條往上收窄。
  function watch(x,y,z,r,h,tall) {
    const b=y+h*.52;
    const n=8;
    turn(x,z,n,[
      [y,r*1.08],[y+.1,r*1.05,shade],[y+.15,r,bronze,metal],
      [b-h*.33,r*.91,wall],[b-h*.30,r*1.05,ash],[b-h*.28,r*1.03,brass,metal],
      [b-h*.24,r*.96,copper,metal],[b-h*.064,r*.96,wall],
      [b-h*.042,r*1.12,ash],[b-h*.028,r*1.1,bronze,metal],[b,r,shade]
    ],pi/n);
    const baseAngle=Math.atan2(s,co);
    for(let j=0;j<n;j++) {
      const a=tau*j/n;
      const u=cs(a)*x-sn(a)*z, v=cs(a)*z+sn(a)*x+r*.89;
      face(baseAngle+a);
      if(tall && j!==4) windowBay(u,b-h*.235,v,r*.4,h*.155,random()<.9?fire:0,true);
      else if(j!==4) {
        rect(u,b-h*.235,v,r*.34,h*.14,voidC);
        rect(u,b-h*.224,v+.005,r*.215,h*.118,fire,light);
      }
      if (j%2===0) {
        const bx=u+r*.33;
        block(bx,y+.05,v-.03,r*.19,h*.405,r*.22,ash);
        medallion(bx,b-h*.065,v+.017,r*.10,r*.13);
      }
    }
    face(baseAngle);
    spire(x,b,z,r,h*.62,tall);
  }

  // 大門的羅盤玫瑰窗；穹頂向外凸起，黃銅羅盤指針懸在琺瑯刻度之上。
  function compass(x,y,z,r) {
    const dot=(a,u,d)=>at(x+r*u*sn(a),y+r*u*cs(a),z+d);
    const ring=(u,d,n=64)=>array(n,i=>dot(i*tau/n,u,d));
    cap(ring(1,0),shade);
    const path=[
      [1,0],[1,.07,bronze,metal],[.95,.09,tip,metal],[.92,.065,bronze,metal],
      [.86,.066,wall],[.84,.087,brass,metal],[.823,.065,fire,light],
      [.79,.04,copper,metal],[.68,.04,shade],[.65,.052,brass,metal],[.62,.045,bronze,metal]
    ];
    for (let k=1;k<path.length;k++){
      const [u,d,c,m]=path[k];
      stitch(ring(...path[k-1].slice(0,2)),ring(u,d),c,m);
    }
    for(let i=0;i<48;i++){
      const a=i*pi/24;
      const w=i%3?.012:.026;
      quad(dot(a-w,.78,.054),dot(a+w,.78,.054),dot(a+w,i%3?.737:.675,.054),dot(a-w,i%3?.737:.675,.054),i%3?brass:tip,metal);
      if(i%3===0) {
        quad(dot(a,.914,.091),dot(a+.029,.87,.09),dot(a,.84,.09),dot(a-.029,.87,.09),core,light);
        glow(dot(a,.883,.11),.095,.5);
      }
    }
    for(let i=0;i<16;i++) {
      const a=i*pi/8;
      const base=dot(a,.204,.131), peak=dot(a,i%2?.42:i%4?.57:.737,.112);
      const w=i%2?.14:.31;
      tri(dot(a-w,.18,.077),peak,base,tip,metal);
      tri(dot(a+w,.18,.077),base,peak,bronze,metal);
      if(i%2===0) {
        const u=a+pi/8;
        for(let j=-1;j<=1;j+=2) {
          tri(dot(u,.552,.045),dot(u+j*.163,.449,.046),dot(u,.39,.048),i%4?ember:fire,light);
        }
      }
    }
    stitch(ring(.19,.135,16),ring(.135,.167,16),[brass,bronze,tip],metal);
    cap(ring(.135,.167,16),azure,light);
    glow(dot(0,0,.21),.58,.92,1);
    // 同心星盤和門上的羅盤分離，齒緣轉動時可透過刻度看見後方的尾光。
    for(let i=0;i<64;i++) {
      const a=i*pi/32,w=.024;
      const p=dot(a,.986,.088),q=dot(a,1.025,.102);
      tri(dot(a-w,.988,.093),dot(a+w,.988,.093),q,brass,orrery);
      tri(dot(a-w,.988,.093),p,q,bronze,orrery);
      if (i%8!==0) continue;
      const blade=dot(a,.989,.135);
      const hub=dot(a,.125,.171);
      const hinge=dot(a,.452,.172);
      const wing=dot(a+.176,.574,.124);
      tri(blade,hinge,wing,bronze,orrery);
      tri(hinge,hub,wing,brass,orrery);
      const arc=array(8,k=>dot(a+.136*sn(k*pi/7),.3+.51*k/7,.159));
      for(let k=0;k<7;k++)
        tube(arc[k],arc[k+1],.005,.005,tip,orrery,3);
    }
  }
  function cathedral() {
    face(0);
    // 入口退至橋尾，外面留出五道不同深度的石拱。
    const z=5.57, y=-.364;
    const verts=arch(0,y,z,1.14,1.17,7);
    // 拱頂上方的山牆以垂直對應的石片封合，入口保持實際深度。
    const upper=verts.map(([x])=>[x,1.44,z]);
    stitch(verts,upper,wall,masonry,false);
    for(const d of [-1,1]) {
      block(d*.759,y,z-.27,.38,1.81,.55,wall,masonry,ash);
      block(d*.848,y,z+.017,.11,1.93,.195,ash,masonry,brass);
    }
    const top=at(0,2.05,z);
    tri(at(-.95,1.44,z),at(.95,1.44,z),top,wall);
    const p=arch(0,y,4.25,.82,.91,7);
    cap(p,voidC);
    stitch(p,verts,shade,masonry,false);
    for (const [w,h,d,mat,tint] of [
      [1.14,1.17,0,masonry,wall],[1.06,1.12,.085,metal,bronze],
      [.995,1.077,.088,metal,brass],[.94,1.025,.03,masonry,shade],
      [.915,.994,-.03,light,fire],[.882,.95,-.13,masonry,ash],
      [.85,.91,-.16,metal,bronze],[.815,.87,-.27,masonry,dark]
    ]) {
      const next=arch(0,y,z+d,w,h,7);
      if(d) stitch(verts,next,tint,mat,false);
      verts.splice(0,verts.length,...next);
    }
    for(let i=0;i<11;i++) {
      const x=(i-5)*.063, h=.785-Math.abs(i-5)*.049;
      rect(x,y,4.28,.048,h,i%2?0x5e4341:copper,metal);
      rect(x,y+.008,4.3,.004,h-.014,ember,light);
    }
    for(let i=0;i<2;i++) rect(0,y+.121+i*.284,4.32,.72,.034,bronze,metal);
    const head=arch(0,y,z+.097,1.161,1.20,10);
    const foot=arch(0,y,z+.103,1.061,1.125,10);
    for(let i=1;i<head.length-2;i++) {
      const v=[lerp(head[i],head[i+1],.066),lerp(head[i],head[i+1],.934),
               lerp(foot[i],foot[i+1],.925),lerp(foot[i],foot[i+1],.075)];
      const crown=v.map(p=>add(p,[0,0,.033]));
      stitch(v,crown,dark);
      cap(crown,[ash,edge,wall,bronze][i%4]);
    }
    for(let i=0;i<3;i++) {
      const a=arch(0,y,5.282-i*.315,.826,.899,7);
      const b=arch(0,y,5.283-i*.315,.772,.856,7);
      stitch(a,b,bronze,metal,false);
      stitch(b,b.map(p=>add(p,[0,0,-.039])),ash,masonry,false);
    }
    block(0,-.362,4.864,.779,.023,.994,dark);
    for(let i=0;i<10;i++) {
      const za=4.3+i*.131;
      quad(at(-.377,-.335,za),at(.377,-.335,za),at(.377,-.335,za+.123),at(-.377,-.335,za+.123),i%2?wall:dark);
    }
    for(const d of [-1,1]){
      turn(d*.638,z+.032,8,[
        [y,.118],[y+.147,.118,shade],[y+.193,.091,bronze,metal],
        [1.165,.077,ash],[1.3,.102,brass,metal],[1.355,.141,bronze,metal],
        [1.442,.13,wall],[1.47,.096,tip,metal]
      ]);
      spire(d*.638,1.47,z+.032,.128,.608);
      tube(at(d*.905,1.45,z+.028),at(0,2.061,z+.028),.098,.06,dark,masonry,6);
      tube(at(d*.907,1.47,z+.126),at(0,2.08,z+.126),.031,.021,brass,metal,5);
      medallion(d*.64,.362,z+.138,.099,.157);
      for(let i=0;i<4;i++){
        const x=d*.638, u=.496+i*.161;
        turn(x,z+.032,8,[[u,.093],[u+.016,.095,bronze,metal],[u+.024,.087,brass,metal]]);
      }
      for(let i=-1;i<=1;i++){
        const xx=d*(.296+i*.119);
        windowBay(xx,.581-Math.abs(xx)*.382,z+.008,.084,.236-.062*i,fire,true);
        const t=(i+1)*.132;
        tube(at(d*(.2+t),1.851-t*.687,z+.047),at(d*(.369+t),1.913-t*.687,z+.048),.021,.006,brass,metal,5);
      }
      for(let i=0;i<7;i++){
        const a=(.17+i*.176)*d;
        medallion(sn(a)*.575,1.207+cs(a)*.565,z+.064,.021,.033);
      }
      watch(d*1.066,-.58,5.32,.373,2.98,true);
      watch(d*1.58,-.7,5.085,.165,1.89,false);
      // 飛扶壁跨過兩座副塔間的露台。
      for (let k=0;k<2;k++){
        const x=d*(.93+k*.27);
        const a=at(x,1.18-k*.39,5.25);
        const b=at(d*(1.53+k*.26),.43-k*.36,5.13);
        tube(a,b,.126,.11,wall,masonry,6);
        tube(add(a,[0,.092,.041]),add(b,[0,.092,.041]),.028,.028,brass,metal,4);
      }
      banner(d*1.06,.65,5.749,.293,1.06);
    }
    compass(0,1.206,z+.048,.532);
    spire(0,2.03,5.6,.119,.541);
  }
  function banner(x,y,z,w,h) {
    tube(at(x-w*.78,y,z),at(x+w*.78,y,z),.023,.023,brass,metal,5);
    const cols=6, rows=8;
    const drape=(j,k)=>{
      const u=j/cols-.5, v=k/rows;
      return at(x+w*(u-.085*sn(v*3)),y-v*h*(1-.385*Math.abs(u)),z+.042*sn(u*9+v*4)+.03*v);
    };
    for(let j=0;j<cols;j++) {
      for(let k=0;k<rows;k++){
        const c=j===0||j===cols-1||k===rows-1?bronze:(j%2?blue:0x2b5183);
        quad(drape(j,k),drape(j+1,k),drape(j+1,k+1),drape(j,k+1),c);
      }
    }
    medallion(x,y-h*.28,z+.06,w*.243,w*.42);
    tri(at(x-.03,y-h*.419,z+.079),at(x,y-h*.67,z+.08),at(x+.03,y-h*.419,z+.079),brass,metal);
    for (const d of [-1,1]) {
      tri(at(x+d*.091,y-h*.284,z+.063),at(x,y-h*.322,z+.063),at(x+d*.049,y-h*.411,z+.064),tip,metal);
    }
  }
  // 其餘港門位於東、西與北面。兩側屋簷順著橋身往中央鐘樓抬高。
  function portal() {
    const y=-.36,z=5.36;
    block(0,y,5.121,1.62,1.48,.465,wall);
    const a=arch(0,y,z,1.36,1.28,5),b=arch(0,y,z+.091,1.23,1.19,5),d=arch(0,y,z+.074,1.14,1.13,5);
    stitch(a,b,ash,masonry,false); stitch(b,d,brass,metal,false); cap(d,shade);
    windowBay(0,y,z+.079,.73,1.018,ember,true);
    for(const side of [-1,1]) {
      watch(side*.815,-.6,5.306,.286,2.08,false);
      windowBay(side*.474,y+.113,z+.089,.135,.59,fire);
      tube(at(side*.87,1.067,5.423),at(0,1.51,5.423),.102,.063,bronze,metal);
      tri(at(side*.81,1.118,5.27),at(0,1.118,5.27),at(0,1.548,5.27),roof);
    }
    medallion(0,1.085,5.409,.149,.254);
    glow(at(0,.1,z+.13),1.19,.53);
  }
  function lantern(x,y,z,r) {
    turn(x,z,6,[
      [y,r*1.31],[y+.063,r,bronze,metal],[y+.17,r*.63,wall],
      [y+.2,r,brass,metal],[y+.306,r*.93,core,light],[y+.34,r*1.21,copper,metal],
      [y+.45,0,brass,metal]
    ]);
    glow(at(x,y+.243,z+.056),r*8,1.33);
  }
  function bridge(a) {
    face(a);
    const front=!a;
    // 鑲嵌石板的通路，兩側地燈、下弦鉚合斜撐、橋頭及信號燈。
    for(let i=0;i<15;i++){
      const z=5.57+.135*i;
      quad(at(-.39,-.36,z),at(.39,-.36,z),at(.39,-.36,z+.131),at(-.39,-.36,z+.131),i%2?0x485470:0x53617a);
    }
    for (const d of [-1,1]) {
      block(d*.299,-.357,6.577,.022,.008,2.054,brass,metal);
      block(d*.606,-.711,6.729,.088,.074,1.983,copper,metal,brass);
      block(d*.634,-.468,6.761,.026,.043,1.855,fire,light);
      for(const z of [5.92,6.71,7.45]) {
        lantern(d*.513,z===6.71?-.207:-.079,z,.083);
        if(front){
          const by=z===6.71?-.207:-.079;
          for(let j=0;j<6;j++){
            const x=d*.513+sn(j*pi/3)*.08, zz=z+cs(j*pi/3)*.08;
            tube(at(x,by+.19,zz),at(x,by+.319,zz),.007,.006,bronze,metal,3);
          }
          const h=z===7.45?.389:.652;
          turn(d*.761,z,6,[[-.698,.097],[-.195,.087,dark],[-.14,.131,bronze,metal],[h*.54,.053,ash]]);
          turn(d*.761,z,6,[[-.146,.123],[-.11,.132,copper,metal],[-.044,.093,brass,metal],[.016,.086,ash],[.035,.097,bronze,metal]]);
          spire(d*.761,h*.54,z,.086,.425);
          tube(at(d*.581,-.747,z-.08),at(d*.751,-.252,z),.088,.05,wall);
          medallion(d*.77,-.313,z+.081,.088,.163);
        }
      }
      for(let i=0;i<8;i++){
        const z=5.925+i*.2;
        tube(at(d*.515,-.378,z),at(d*.515,-.128,z),.022,.021,bronze,metal,4);
        if (front) {
          tube(at(d*.35,-.348,z),at(d*.35,-.348,z+.096),.013,.014,tip,metal,4);
          quad(at(d*.323,-.346,z-.046),at(d*.372,-.346,z),at(d*.323,-.346,z+.046),at(d*.307,-.346,z),copper,metal);
          if(i<7) tube(at(d*.515,-.18,z),at(d*.515,-.326,z+.2),.009,.009,bronze,metal,4);
        }
      }
      tube(at(d*.515,-.131,5.744),at(d*.515,-.131,7.492),.024,.024,brass,metal,4);
      for(let i=0;i<5;i++){
        const x=(i+1)/6, z=5.724+x*1.873;
        const h=-1.787+x*.87;
        tube(at(d*.348,h,z-.156),at(d*.568,-.634,z),.066,.041,bronze,metal,4);
      }
      // 懸鏈以拋物線近似，末端接在有支撐的門柱與信號塔上。
      if(front) {
        const hanging=t=>at(d*(.939-.178*t),1.039-.784*t-1.64*t*(1-t),5.585+1.875*t);
        for(let k=0;k<14;k++){
          tube(hanging(k/14),hanging((k+1)/14),.012,.012,brass,metal,4);
          if (k%3===1) {
            const p=hanging(k/14);
            tube(p,add(p,[0,-.073,0]),.013,.025,bronze,metal,4);
            glow(add(p,[0,-.064,0]),.12,.64);
          }
        }
      }
    }
    for(let j=0;j<3;j++) {
      const capZ=7.78+.064*j;
      block(0,-.769+j*.114,capZ,.894-j*.223,.11,.134,dark,masonry,brass);
    }
    medallion(0,-.63,7.894,.132,.146);
    for(let i=0;i<8;i++) {
      const angle=i*pi/4;
      const p=(a,h)=>at(sn(a)*h,-.345,6.598+cs(a)*h);
      tri(p(angle,.305),p(angle+.41,.105),p(angle,.039),bronze,metal);
      tri(p(angle,.305),p(angle-.41,.105),p(angle,.039),tip,metal);
    }
  }

  // 兩層小屋聚落，每棟山牆、出簷及煙囪獨立生成。
  function house(r,y,w,h,depth) {
    const e=y+h*.61;
    const stone=[wall,0x536483,0x384865,0x505a73][Math.floor(random()*4)];
    block(0,y,r-depth/2,w,h*.61,depth,stone);
    const roofAngle=(random()-.5)*.13;
    const ridge=h*(.39+roofAngle);
    for(const dir of [-1,1]){
      const z=r-depth*(dir<0?1:0);
      tri(at(-w*.5,e,z),at(w*.5,e,z),at(0,e+ridge,z),stone);
      const p=(j,z)=>at(dir*w*j,e+ridge*(1-j*1.795),z);
      quad(p(.568,r+.053),p(.568,r-depth-.053),p(0,r-depth-.053),p(0,r+.053),dir<0?tile:roof);
      tube(p(.57,r+.054),p(0,r+.054),.017,.016,bronze,metal,3);
      for(let row=1;row<5;row++) {
        const u=row*.107;
        quad(add(p(u,r+.042),[0,.007,0]),add(p(u,r-depth-.041),[0,.007,0]),
             add(p(u+.027,r-depth-.041),[0,.007,0]),add(p(u+.027,r+.042),[0,.007,0]),0x16293e);
      }
      rect(dir*w*.451,y,r+.006,.025,h*.619,dark);
      tube(at(dir*w*.363,e-.018,r+.012),at(0,e+ridge*.698,r+.018),.012,.011,ash,masonry,3);
    }
    rect(0,e-.045,r+.003,w,.036,bronze,metal);
    for(let i=-1;i<=1;i+=2) {
      const x=i*w*.198;
      rect(x,y+h*.162,r+.003,w*.219,h*.305,shade);
      if(random()>.13) {
        rect(x,y+h*.198,r+.006,w*.122,h*.226,fire,light);
        rect(x,y+h*.347,r+.012,w*.169,.011,dark);
        rect(x,y+h*.184,r+.012,w*.245,.012,ash);
        glow(at(x,y+h*.33,r+.034),w*.76,.64);
      }
    }
    if(random()>.32) {
      block(w*.334,e+h*.039,r-depth*.64,w*.147,h*.354,w*.139,shade);
      block(w*.334,e+h*.39,r-depth*.64,w*.18,.037,w*.178,bronze,metal);
    }
    medallion(0,e+.07,r+.009,.04,.056);
  }

  // 依照既有空港結構，避開橋頭、逐段填入塔樓、屋脊與拱廊。
  cathedral();
  for(let i=0;i<4;i++) {
    const angle=i*pi/2;
    face(angle);
    if(i) portal();
    bridge(angle);
  }
  for(let i=0;i<16;i++) {
    if(i%4===0) continue;
    const a=i*pi/8;
    face(a);
    const h=i%4===2?2.285:1.624;
    watch(0,-.12,5.52,i%4===2?.295:.202,h+random()*.412,i%4===2);
    for(const side of [-1,1]){
      const u=side*.358;
      turn(u,5.7,5,[[-.565,.102],[.063,.092,wall],[.102,.129,brass,metal],[.142,.071,shade]]);
      spire(u,.128,5.701,.109,.607+random()*.4);
    }
    for(const side of [-1,1]){
      const u=.294*side;
      block(u,-1.59,5.782,.097,.912,.114,wall,masonry,bronze);
      medallion(u,-1.21,5.861,.069,.106);
      for(let k=0;k<3;k++) {
        const dx=side*(.145+k*.064);
        tube(at(dx,-.563,6.04),at(dx*.855,-.19,5.981),.02,.016,bronze,metal,3);
      }
    }
    // 空港下層翼樓，將原本的岩壁支柱引導到尖底燈座。
    const m=i%4===2?1.29:1;
    turn(0,5.456,8,[
      [-2.005-m*1.245,.001],[-2.008-m*.931,.08,brass,metal],
      [-2.008-m*.791,.081,fire,light],[-2.008-m*.692,.142,bronze,metal],
      [-2.086,.349,[dark,wall]],[-1.967,.401,bronze,metal],[-1.704,.394,shade]
    ]);
    glow(at(0,-2.008-m*.855,5.52),.61,.75);
    if (i%4===2) banner(0,-.679,6.247,.37,1.08);
    else {
      for(const side of [-1,1]) {
        rect(side*.213,-1.103,6.122,.065,.233,fire,light);
        glow(at(side*.213,-.986,6.137),.285,.69);
      }
    }
  }
  for(let i=0;i<64;i++) {
    const a=i*pi/32;
    if(Math.abs(sn(2*a))<.383) continue;
    face(a);
    house(4.914,-.59,.427,.935+random()*.991,.403);
    if(i%4!==0) {
      house(5.691,-.742,.519,.523+random()*.81,.513);
      windowBay(0,-1.107,5.894,.298,.26,random()>.135?core:0);
      glow(at(0,-1.628,5.132),.399,.58);
    }
  }
  // 下城環形通廊從外圈露台內縮，連續窗格間插入橫樑與支柱。
  for(let i=0;i<56;i++) {
    const a=(i+.5)*tau/56;
    if(Math.abs(sn(2*a))<.165) continue;
    face(a);
    const z=5.23;
    block(0,-1.704,z-.135,.591,.388,.306,dark,masonry,ash);
    windowBay(0,-1.678,z+.026,.245,.322,random()>.127?fire:0,true);
    for(const side of [-1,1]) {
      rect(side*.19,-1.653,z+.023,.061,.169,ember,light);
    }
    block(.274,-1.714,z+.033,.069,.443,.124,ash,masonry,brass);
    for(const side of [-1,1]) {
      tube(at(side*.233,-1.705,5.439),at(side*.242,-1.165,5.746),.037,.061,wall,masonry,4);
      tube(at(side*.234,-1.576,5.542),at(side*.234,-1.18,5.806),.012,.014,bronze,metal,4);
    }
    // 下層石廊的欄杆、角燈與銅緣。
    for(let j=-2;j<=2;j++) {
      const u=j*.121;
      block(u,-1.728,5.543,.018,.147,.018,ash);
    }
    block(0,-1.596,5.54,.65,.029,.036,bronze,metal,brass);
  }
  face(0);
  for(let i=0;i<2;i++){
    const y=i?-1.784:-.827;
    const r=i?5.701:6.009;
    turn(0,0,80,[[y,r],[y+.029,r,i?ember:fire,light]]);
  }
  // 取樣既有石錐的外表。每次由外朝軸心投射，讓發光岩脈跟著真實斷面轉折。
  const rock=model.base.children.find(o=>o.name==='懸岩');
  const cast=new T.Raycaster();
  const seam=(a,y)=>{
    const x=sn(a), z=cs(a);
    cast.ray.origin.set(8*x,y,8*z);
    cast.ray.direction.set(-x,0,-z);
    const p=cast.intersectObject(rock,false)[0];
    if(!p) return null;
    return add(p.point.toArray(),[x*.03,0,z*.03]);
  };
  function crystal(p,axis,r,len,hot) {
    const u=unit(cross(axis,[1,0,.02])),v=unit(cross(axis,u));
    const make=(t,f,r0)=>array(5,j=>{
      const a=j*tau/5+r0;
      return add(add(p,scale(axis,t*len)),add(scale(u,cs(a)*f*r),scale(v,sn(a)*f*r)));
    });
    const bot=make(-.31,.36,.19), mid=make(0,.95,0), cap=make(.68,.52,.25);
    const point=add(p,scale(axis,len));
    const pale=hot?[0xb1592f,0xf38a32,0xffc048,0xfc7722,0x89371c]:[voidC,wall,shade,dark,ash];
    const m=hot?light:shards;
    for(let k=0;k<5;k++){
      const j=(k+1)%5;
      quad(bot[k],bot[j],mid[j],mid[k],hot?0x9d3811:shade,m,pale[k]);
      quad(mid[k],mid[j],cap[j],cap[k],pale[k],m,hot?[fire,core,fire,ember,0xffc283][k]:pale[j]);
      tri(cap[k],cap[j],point,pale[k],m,hot?core:ash,hot?core:pale[j]);
    }
    if (hot) glow(add(p,scale(axis,len*.62)),len*1.46,.89);
  }
  if(rock) {
    rock.updateWorldMatrix(true,false);
    for(let i=0;i<11;i++){
      const baseAngle=i*tau/11+(random()-.5)*.251;
      const h=-2.22-random()*.861;
      const bottom=i%3===0?-7.78:-5.21-random()*1.81;
      let anchor=null;
      const steps=i%3===0?24:16;
      for(let j=0;j<=steps;j++) {
        const t=j/steps,y=h+(bottom-h)*t;
        const a=baseAngle+.163*sn(5.16*t+i*3)+.411*t+.088*(random()-.5);
        const p=seam(a,y);
        if(p&&anchor&&Math.hypot(...sub(p,anchor))<1.525){
          const main=i%3===0;
          const width=(main?.052:.027)*(.5+random()*.74);
          tube(anchor,p,width,width*.91,random()>.41?fire:ember,light,3);
          if(j%3===0||main) glow(p,width*21,.82);
          if(j%5===2) {
            const side=random()>.5?1:-1;
            const q=seam(a+side*.135,y-.179);
            if(q) tube(p,q,width*.739,.007,ember,light,3);
          }
          if(j%6===4 && y<-3.57){
            const axis=unit([sn(a)*.56,-.91,cs(a)*.56]);
            crystal(p,axis,.105+random()*.075,.543+random()*.437,main);
            crystal(add(p,[.088,.04,.071]),unit([sn(a+.237),-1,cs(a+.237)]),.062,.432,!main&&i%2===1);
          }
        }
        anchor=p;
      }
    }
  }
  for(let i=0;i<92;i++) {
    const a=random()*tau;
    const h=random();
    const y=-3.18-5.206*h;
    const r=5.44-3.84*h+random()*1.565;
    const size=.034+Math.pow(random(),2)*.135;
    const dir=unit([(random()-.5)*.71,-1,(random()-.5)*.71]);
    crystal([r*sn(a),y,r*cs(a)],dir,size*(.6+random()),size*(1.3+random()*2.8),i%13===3);
  }
  // 岩心尾端的帶狀碎鑽，留下中心延伸的剪影。
  for(let i=0;i<9;i++) {
    const a=i*tau/9, p=[sn(a)*.62,-7.482,cs(a)*.62];
    crystal(p,unit([-p[0]*.32,-1,-p[2]*.32]),.19+random()*.13,.62+random()*.65,i%3===0);
  }

  function install(batch,name,material) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(batch.xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(batch.rgb,3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);
    mesh.name=name;harbor.add(mesh);
    return mesh;
  }
  const attrs={vertexColors:true,side:T.DoubleSide,flatShading:true};
  install(masonry,'城牆與屋頂',new T.MeshLambertMaterial(attrs));
  install(metal,'黃銅門飾與鉚釘',new T.MeshStandardMaterial({...attrs,roughness:.46,metalness:.31}));
  install(light,'窗燈與岩漿',new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,toneMapped:false}));
  const loose=install(shards,'懸浮碎礦',new T.MeshLambertMaterial(attrs));
  const clock=install(orrery,'星盤黃銅游環',new T.MeshStandardMaterial({...attrs,roughness:.31,metalness:.42}));
  clock.geometry.translate(0,-1.206,-5.618);
  clock.position.set(0,1.206,5.618);
  const cloud = new T.BufferGeometry();
  cloud.setAttribute('position',new T.Float32BufferAttribute(glowXYZ,3));
  cloud.setAttribute('params',new T.Float32BufferAttribute(glowParams,4));
  const flareMaterial = new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:`
      uniform float clock; attribute vec4 params; varying vec3 lamp;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        float pulse=.95+.036*sin(clock*2.6+params.w)+.023*cos(clock*.91+params.w*5.);
        lamp=vec3(params.y*pulse,params.z,params.x);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(params.x*320.*projectionMatrix[1][1]/max(1.,-v.z),2.,166.);
      }`,
    fragmentShader:`
      varying vec3 lamp;
      void main(){
        vec2 q=abs(gl_PointCoord-.5)*2.;
        float r=length(q);
        float h=pow(max(1.-r,0.),3.1);
        float glint=exp(-18.*min(q.x,q.y))*(1.-smoothstep(.0,.82,r));
        float a=h*.54+.13*glint+exp(-22.*r)*.65;
        vec3 amber=vec3(1.,.435+.29*a,.067+.245*a);
        vec3 ice=vec3(.155+.26*a,.734,1.);
        gl_FragColor=vec4(mix(amber,ice,lamp.y),a*lamp.x);
      }`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  });
  const flares=new T.Points(cloud,flareMaterial);
  flares.name='港口與礦脈暈光';
  harbor.add(flares);
  return timeSeconds=>{
    flareMaterial.uniforms.clock.value=timeSeconds;
    // 各組碎片的共同質心只有輕微起伏，讓岩脈與岩面維持密合。
    loose.position.y=Math.sin(timeSeconds*.62)*.041;
    clock.rotation.z=-timeSeconds*.084;
  };
};




  // 塔冠採八角平面，主殿、環廊、飛扶壁和尖塔都從同一組軸線放樣。
  const buildCrown = (T, model) => {
    const root = new T.Group();
    root.name = '曙光聖堂';
    model.floors.at(-1).group.add(root);
    root.rotation.y = Math.PI / 8;

    const tau = Math.PI * 2, oct = Math.PI / 4, half = oct / 2;
    const dark = 0x19233f, shadow = 0x27314d, iron = 0x475576, stone = 0x73829e;
    const marble = 0xb2bbc8, bronze = 0x91613a, gold = 0xd9a65b, bright = 0xffda8f;
    const navy = 0x0f2246, blue = 0x173462, azure = 0x28588a;
    const amber = 0xffb342, honey = 0xffdc83, white = 0xfff7c6, fire = 0xe87924;

    const palette = new Map();
    const color = hex => {
      if (!palette.has(hex)) palette.set(hex, new T.Color(hex));
      return palette.get(hex);
    };
    const point = (a, r, y, x = 0) =>
      [Math.sin(a) * r + Math.cos(a) * x, y, Math.cos(a) * r - Math.sin(a) * x];
    const move = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
    const repeat = (n, fn, phase = 0) => Array.from({length:n}, (_, i) => fn(phase + i*tau/n, i));
    const origin = [0, 0, 0];

    // 將所有同材質的切面一次送入顯示卡，保留局部色差和實體折線。
    function batch() {
      const vertices = [], colors = [];
      function tri(a,b,c,hex) {
        vertices.push(...a,...b,...c);
        const {r,g,b:blue} = color(hex);
        colors.push(r,g,blue,r,g,blue,r,g,blue);
      }
      function quad(a,b,c,d,h) { tri(a,b,c,h); tri(a,c,d,h); }
      function connect(a,b,h) {
        for (let j=0;j<a.length;j++) {
          const k=(j+1)%a.length;
          quad(a[j],a[k],b[k],b[j],Array.isArray(h) ? h[j%h.length] : h);
        }
      }
      function fan(row,p,h) {
        row.forEach((a,j) => tri(a,row[(j+1)%row.length],p,Array.isArray(h) ? h[j%h.length] : h));
      }
      function turn(center,n,rows,phase=0,cap=false) {
        let last;
        for (const [y,r,h] of rows) {
          const ring = repeat(n, a => move(center,point(a,r,y)),phase);
          if (last) connect(last,ring,h);
          last = ring;
        }
        if (cap) fan(last,move(center,[0,rows.at(-1)[0],0]),cap);
      }
      function mesh(name, material, target=root) {
        const geo = new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        geo.computeVertexNormals();
        const obj = new T.Mesh(geo,material);
        obj.name = name;
        target.add(obj);
        return obj;
      }
      return {tri,quad,connect,fan,turn,mesh};
    }
    const wall=batch(), brass=batch(), glass=batch(), halo=[];
    const light=(p,size,tint,strength)=>halo.push([p,size,tint,strength]);
    const frame=(a,r,y=0,center=origin) => (x,h,d=0) => move(center,point(a,r+d,y+h,x));
    function jewel(p,w,h) {
      const row = [[0,-h],[w,0],[0,h],[-w,0]];
      const shape=(s,d)=>row.map(([x,y])=>p(x*s,y*s,d));
      brass.connect(shape(1,0),shape(.76,w*.42),[bronze,gold,bright,gold]);
      wall.fan(shape(.76,w*.42),p(0,0,w*.69),[navy,blue,azure,blue]);
    }

    // 窗楣由兩段尖拱相接，窗洞依序壓進石框、銅框和深色窗套。
    function lancet(at,w,h,detail,tint) {
      const path=[[-1,0],[1,0],[1,.62],[.93,.74],[.71,.84],[.37,.93],[0,1],
        [-.37,.93],[-.71,.84],[-.93,.74],[-1,.62]];
      const outline=(s,d) => path.map(([x,y]) => at(w*x*s,h*y*s+w*(1-s)*.55,d*w));
      const outer=outline(1.09,.03), lip=outline(1,.19), edge=outline(.89,.20), inner=outline(.81,.06);
      wall.connect(outer,lip,[iron,stone,stone,marble,marble,stone,stone,stone,iron]);
      brass.connect(lip,edge,detail ? gold : bronze);
      wall.connect(edge,inner,shadow);
      glass.fan(inner,at(0,h*.37,.075*w),[tint,honey,tint,amber,fire,honey,honey,amber,fire,tint,honey]);
      if (detail) {
        const bar = (l,b,r,t,c,d=.13) => brass.quad(at(l*w,b*h,d*w),at(r*w,b*h,d*w),
          at(r*w,t*h,d*w),at(l*w,t*h,d*w),c);
        bar(-.056,.035,.056,.67,bronze);
        bar(-.81,.16,.81,.177,bronze);
        bar(-.81,.50,.81,.517,bronze);
        for (const side of [-1,1]) {
          const p=(x,y)=>at(side*x*w,y*h,.14*w);
          brass.quad(p(0,.56),p(.36,.66),p(.4,.63),p(.025,.522),bronze);
          brass.quad(p(.36,.66),p(.80,.54),p(.79,.51),p(.36,.63),bronze);
        }
        const rosette = repeat(8,a=>at(Math.sin(a)*w*.27,h*.681+Math.cos(a)*w*.31,w*.16));
        brass.fan(rosette,at(0,h*.681,w*.19),bronze);
        glass.fan(repeat(8,a=>at(Math.sin(a)*w*.17,h*.681+Math.cos(a)*w*.21,w*.21)),
          at(0,h*.681,w*.22),white);
      }
      light(at(0,h*.44,w*.32),w*2.9,amber,detail?.35:.22);
    }

    // 屋面以折線收分，簷部外翹。銅質角脊沿坡度貼合整座塔尖。
    function roof(center,a,n,r,y,h,major=false) {
      const profile = [[0,1.07],[.055,1.07],[.13,.84],[.29,.61],[.68,.285],[1,.09]];
      wall.turn(center,n,profile.map(([t,s],i)=>[y+t*h,s*r,
        i===1 ? bronze : i===2 ? [gold,bright] : i===3 ? [navy,blue] : [blue,navy,blue,azure]]),a);
      // 在兩道長斜面上畫出疊瓦下緣，瓦縫跟著尖塔斜率和周長收細。
      if (r>.12) {
        const seam=major?.005:.003;
        for (const i of [3,4]) {
          const [t,s]=profile[i], [tt,ss]=profile[i+1];
          const count=major ? 5 : 3;
          for (let j=1;j<count;j++) {
            const y0=y+h*(t+(tt-t)*j/count), rr=r*(s+(ss-s)*j/count)+.002;
            wall.turn(center,n,[[y0-seam,rr+seam],[y0,rr+seam,dark],
              [y0+seam*.7,rr,[blue,azure]]],a);
          }
        }
      }
      repeat(n,angle=>{
        let last;
        for (const [t,s] of profile.slice(1)) {
          const p=(depth,x)=>move(center,point(angle,r*s+depth,y+h*t,x));
          const w=r*(.036-.023*t);
          const row=[p(-w,-w),p(w*.58,0),p(-w,w)];
          if (last) {
            brass.quad(last[0],last[1],row[1],row[0],major?bright:gold);
            brass.quad(last[1],last[2],row[2],row[1],bronze);
          }
          last=row;
        }
      },a);
      if (major) {
        for (const [t,s] of [[.29,.61],[.68,.285]]) {
          brass.turn(center,n,[[y+t*h-.012,r*s+.022],[y+t*h+.006,r*s+.015,gold]],a);
        }
        // 屋頂老虎窗沿屋脊向上收尖，弧楣框住中央的八芒星玻璃。
        repeat(8,b=>{
          const p=frame(b,.345,y+.206);
          const rim=[[-.084,0],[.084,0],[.076,.109],[0,.248],[-.076,.109]];
          const profile=(scale,d)=>rim.map(([x,v])=>p(x*scale,v*scale,d));
          wall.connect(profile(1,-.146),profile(1,.008),[shadow,iron,azure,blue,iron]);
          brass.connect(profile(1,.008),profile(.88,.015),[gold,bronze,bright,gold,bronze]);
          wall.fan(profile(.88,.015),p(0,.075,.016),dark);
          const q=(x,z,d)=>p(x,.091+z,.022+d);
          const star=repeat(16,(t,i)=>q((i%2?.015:.047)*Math.sin(t),(i%2?.024:.082)*Math.cos(t),0));
          glass.fan(star,q(0,0,.009),[amber,honey]);
          brass.quad(p(-.088,-.012,.024),p(.088,-.012,.024),p(.088,.009,.024),p(-.088,.009,.024),gold);
          light(q(0,0,.016),.117,amber,.49);
        });
      }
    }
    function finial(center,y,r,h) {
      brass.turn(center,6,[
        [y,r*.55],[y+h*.1,r*.95,bronze],[y+h*.2,r*.95,bright],
        [y+h*.3,r*.44,gold],[y+h*.36,r*.57,bright],[y+h,r*.035,gold]
      ]);
    }

    // 倒角基壇與嵌銅階梯。外圈扶柱與內殿的拱頂彼此錯開半個柱距。
    wall.turn(origin,32,[
      [.463,1.19],[.494,1.30,shadow],[.518,1.31,gold],[.558,1.29,stone],
      [.558,1.18,iron],[.576,1.16,bronze],[.576,.98,stone],[.60,.955,marble],
      [.60,.884,iron],[.635,.85,gold],[.635,.7,marble]
    ],0,iron);
    wall.turn(origin,8,[
      [.6,.78],[.71,.78,shadow],[.75,.73,stone],[.775,.74,gold],[1.31,.74,[stone,iron]],
      [1.35,.76,marble],[1.379,.76,bronze],[1.411,.72,gold],[1.411,.61,stone],
      [1.54,.59,navy],[1.60,.51,blue],[1.64,.51,gold],[1.67,.49,stone],
      [2.42,.49,[stone,iron]],[2.45,.53,marble],[2.49,.53,bronze],[2.52,.49,gold],
      [2.59,.442,shadow]
    ],half,navy);

    // 下殿每一跨都有一座外挑山牆，嵌玫瑰窗和成對的發光長窗。
    function gable(a) {
      const p=frame(a,.781);
      const base = [[-.218,.66],[.218,.66],[.218,1.184],[0,1.50],[-.218,1.184]];
      const row=d=>base.map(([x,y])=>p(x,y,d));
      wall.connect(row(-.15),row(0),[iron,stone,blue,navy,stone]);
      wall.fan(row(0),p(0,1),shadow);
      for (const s of [-1,1]) {
        const e = (x,y,d)=>p(x*s,y,d);
        wall.quad(e(0,1.537,-.19),e(.24,1.18,-.19),e(.24,1.18,.043),e(0,1.537,.043),blue);
        brass.quad(e(0,1.537,.043),e(.24,1.18,.043),e(.237,1.14,.043),e(0,1.497,.043),gold);
        wall.quad(e(.182,.66,.028),e(.225,.66,.028),e(.225,1.19,.028),e(.182,1.23,.028),stone);
        wall.quad(e(.225,.66,-.04),e(.225,.66,.028),e(.225,1.19,.028),e(.225,1.19,-.04),iron);
        lancet(frame(a,.782,.707,point(a,0,0,s*.086)),.07,.423,false,s===1?honey:amber);
      }
      const ring = (r,d) => repeat(24,t=>p(Math.sin(t)*r,1.251+Math.cos(t)*r,d));
      wall.connect(ring(.116,.002),ring(.103,.029),stone);
      brass.connect(ring(.103,.029),ring(.093,.029),gold);
      wall.connect(ring(.093,.029),ring(.087,.008),dark);
      glass.fan(ring(.087,.008),p(0,1.251,.012),[fire,honey,amber]);
      repeat(8,t=>{
        const q=(d,x)=>p(Math.sin(t)*d+Math.cos(t)*x,1.251+Math.cos(t)*d-Math.sin(t)*x,.022);
        brass.quad(q(.023,-.004),q(.087,-.006),q(.087,.006),q(.023,.004),bronze);
      });
      brass.fan(ring(.031,.024),p(0,1.251,.035),bronze);
      glass.fan(ring(.021,.029),p(0,1.251,.042),white);
      light(p(0,1.251,.039),.215,honey,.34);
      finial(point(a,.79,0),1.48,.026,.156);
    }

    // 飛扶壁有獨立的內弧、側面和斜面壓頂，兩層之間保留通光間隙。
    function arch(a,from,to,high,low,w) {
      let previous;
      for (let i=0;i<=8;i++) {
        const t=i/8, r=from+(to-from)*t;
        const top=high+(low-high)*t;
        const bottom=top-w*(.96+4.82*t**4+1.49*(1-t)**5);
        const q=(x,y)=>point(a,r,y,w*x);
        const next=[q(-1,bottom),q(1,bottom),q(1,top),q(1.2,top+.004),
          q(0,top+w*.73),q(-1.2,top+.004),q(-1,top)];
        if (previous) wall.connect(previous,next,[shadow,stone,bronze,gold,bright,bronze,iron]);
        previous=next;
      }
      if (w>.05) {
        // 內拱的雙弧筋分擔推力，外側以透空的肋片接上斜扶壁。
        const pointAt=(t,x,f)=>point(a,from+(to-from)*t,
          high+(low-high)*t-w*(.82+f*(.82+2.2*Math.sin(t*Math.PI)+2*t*t)),x*w);
        for (const x of [-.76,.76]) {
          let last;
          for (let j=0;j<=12;j++) {
            const t=j/12;
            const next=[pointAt(t,x,1),pointAt(t,x,1.21),pointAt(t,x*.64,1.21),pointAt(t,x*.64,1)];
            if (last) wall.connect(last,next,[stone,bronze,iron,marble]);
            if ([3,6,9].includes(j)) {
              const column=u=>[pointAt(t-.018,x,u),pointAt(t+.018,x,u),
                pointAt(t+.018,x*.64,u),pointAt(t-.018,x*.64,u)];
              wall.connect(column(0),column(1.04),[gold,bronze,iron,bronze]);
            }
            last=next;
          }
        }
      }
    }

    repeat(8,(a,i)=>{
      gable(a);
      lancet(frame(a,.49*Math.cos(half)+.001,1.708),.124,.643,true,i%3?honey:amber);
      const b=a+half, center=point(b,1.106,0);
      const tall=i%2===0, y=tall ? 1.906 : 1.592;
      wall.turn(center,8,[
        [.54,.205],[.638,.205,iron],[.69,.174,stone],[.74,.174,gold],
        [.817,.146,shadow],[y-.401,.146,[stone,iron]],[y-.374,.17,marble],
        [y-.335,.17,bronze],[y-.307,.143,gold],[y-.036,.143,iron],
        [y,.164,stone],[y+.021,.164,gold]
      ],b+half);
      repeat(4,t=>{
        lancet(frame(t,.143*Math.cos(half)+.001,y-.293,center),.045,.228,false,honey);
        lancet(frame(t,.146*Math.cos(half)+.001,.866,center),.036,y-1.31,false,amber);
        const axis=t+oct;
        const p=frame(axis,.146*Math.cos(half)+.001,.84,center);
        const pilaster=(w,h,d)=>[p(-w,h,0),p(-w*.54,h,d),p(w*.54,h,d),p(w,h,0)];
        wall.connect(pilaster(.04,-.043,.015),pilaster(.028,y-1.32,.02),[iron,stone,iron,shadow]);
        brass.connect(pilaster(.028,y-1.32,.02),pilaster(.039,y-1.26,.027),[bronze,gold,bright,bronze]);
        jewel(frame(axis,.157,y-.586,center),.032,.085);
        jewel(frame(axis,.134,y-.185,center),.045,.093);
      },b);
      const band=(d,r)=>repeat(8,t=>move(center,point(t,r,y-d)),b+half);
      glass.connect(band(.366,.171),band(.351,.171),[honey,amber]);
      roof(center,b+half,8,.18,y+.015,tall?.728:.55);
      finial(center,y+(tall?.738:.56),.033,tall?.339:.244);
      arch(b,.466,1.045,tall?2.35:2.17,y-.325,.059);
      arch(b,.661,1.064,1.43,1.15,.043);

      // 主殿轉角的束柱從基壇連續升到屋面，在大尖塔旁形成第二重冠冕。
      const pillar=point(b,.489,0);
      wall.turn(pillar,6,[
        [1.41,.097],[1.65,.097,iron],[1.696,.073,gold],[2.279,.061,[iron,stone,marble]],
        [2.319,.08,bronze],[2.37,.075,gold],[2.49,.082,stone],[2.55,.098,iron],
        [2.586,.096,gold],[2.708,.067,stone],[2.732,.082,bright]
      ],b);
      jewel(frame(b,.553,2.14),.048,.156);
      jewel(frame(b,.569,2.556),.051,.086);
      roof(pillar,b,6,.089,2.731,tall?.41:.33);
      finial(pillar,tall?3.126:3.046,.022,.196);
      const pilaster=point(b,.706,0);
      wall.turn(pilaster,6,[[.65,.105],[.82,.093,bronze],[1.34,.07,stone],[1.381,.091,gold],
        [1.498,.066,iron],[1.53,.078,bright],[1.823,.008,blue]],b);

      // 環廊沿外緣設置纖細的雙層銅欄，正對花窗的位置留一盞引路燈。
      const post=point(a,1.236,0);
      wall.turn(post,8,[[.55,.077],[.622,.076,iron],[.656,.058,gold],[.81,.04,stone],
        [.845,.067,bronze],[.861,.061,gold],[.861,.044,bright]],a);
      glass.turn(post,6,[[.861,.042],[.936,.05,honey],[.966,.02,amber]],a);
      finial(post,.946,.047,.185);
      light(move(post,[0,.91,0]),.19,amber,.61);
      repeat(4,(_,j)=>{
        for (const side of [-1,1]) {
          const center=point(a+side*(j+1)*oct/10,1.23,0);
          brass.turn(center,4,[[.558,.014],[.715,.009,j%2===0?gold:bronze]],a);
        }
      });
    });
    for (const h of [.59,.711]) {
      brass.turn(origin,48,[[h,1.24],[h+.017,1.24,bronze],[h+.024,1.226,gold],[h,1.218,bronze]]);
    }
    roof(origin,half,8,.495,2.57,1.028,true);
    brass.turn(origin,12,[[3.49,.078],[3.541,.085,bronze],[3.579,.102,gold],[3.623,.112,bright],
      [3.655,.142,bronze],[3.676,.142,gold],[3.676,.066,bright],[3.713,.027,gold]],0,bright);

    // 天球儀的子午圈和斜黃道使用矩形銅帶，刻度與帶面一起轉動。
    const dial = new T.Group(), axis = new T.Group();
    dial.name='黃道與星位'; axis.name='穹頂天球儀'; axis.position.y=4.003;
    root.add(axis); axis.add(dial);
    function meridian(batch,r,w,tilt,yaw,engraved) {
      const orient=new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt,yaw,0,'YXZ'));
      const p=(a,radial,y)=>new T.Vector3(...point(a,radial,y)).applyMatrix4(orient).toArray();
      const ring=(d,h)=>repeat(64,a=>p(a,r+d,h));
      batch.connect(ring(w,-w),ring(w,w),gold);
      batch.connect(ring(w,w),ring(-w,w),bright);
      batch.connect(ring(-w,w),ring(-w,-w),bronze);
      batch.connect(ring(-w,-w),ring(w,-w),bronze);
      if (engraved) repeat(24,(a,j)=>{
        const d=j%3?.012:.04;
        batch.quad(p(a-.023,r+w+.001,-d/2),p(a+.023,r+w+.001,-d/2),
          p(a+.023,r+w+.001,d/2),p(a-.023,r+w+.001,d/2),bright);
      });
    }
    const orbit=batch(), stationary=batch();
    meridian(stationary,.335,.016,Math.PI/2,.24,true);
    meridian(stationary,.337,.009,Math.PI/2,.24+Math.PI/2,false);
    meridian(orbit,.402,.013,.418,0,true);
    meridian(orbit,.26,.012,1.27,1.21,false);
    const gem=batch();
    gem.turn(origin,8,[[-.218,.001],[-.061,.097,[fire,amber,honey,white]],
      [.042,.112,[honey,white,amber,honey]],[.218,.001,[white,honey,amber,white]]],half);
    const brassMat=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:32,
      specular:0x8a632e,side:T.DoubleSide});
    const litMat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
    const crystal=gem.mesh('琥珀星核',litMat,axis);
    orbit.mesh('斜黃道與刻度',brassMat,dial);
    // 固定子午圈在天球儀局部原點，兩極分別銜接穹頂和指星針。
    stationary.mesh('子午線',brassMat,axis); brass.mesh('簷角與銅飾',brassMat);
    wall.mesh('八角聖堂與扶壁',new T.MeshPhongMaterial({vertexColors:true,flatShading:true,
      shininess:16,specular:0x242940,side:T.DoubleSide}));
    glass.mesh('琥珀花窗',litMat);
    const needle=batch();
    needle.turn(origin,8,[[.316,.032],[.337,.063,bronze],[.373,.064,bright],
      [.392,.041,gold],[.482,.026,gold],[.501,.041,bright],[.765,.002,gold]]);
    needle.mesh('指星針',brassMat,axis);

    light([0,4.003,0],.52,honey,.85);
    // 光暈合併為一批朝向鏡頭的柔光片，保留景深遮擋，無須貼圖或後製。
    const vertices=[], offsets=[], colors=[];
    for (const [p,size,tint,intensity] of halo) {
      const c=color(tint);
      for (const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
        vertices.push(...p); offsets.push(x,y,size); colors.push(c.r,c.g,c.b,intensity);
      }
    }
    const bill=new T.BufferGeometry();
    bill.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    bill.setAttribute('offset',new T.Float32BufferAttribute(offsets,3));
    bill.setAttribute('glowTint',new T.Float32BufferAttribute(colors,4));
    const glow=new T.Mesh(bill,new T.ShaderMaterial({
      transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec3 offset;
        attribute vec4 glowTint;
        varying vec4 tint; varying vec2 uvGlow;
        void main() {
          vec4 p=modelViewMatrix*vec4(position,1.);
          p.xy+=offset.xy*offset.z;
          p.z+=offset.z*.18;
          gl_Position=projectionMatrix*p;
          uvGlow=offset.xy; tint=glowTint;
        }`,
      fragmentShader:`
        varying vec4 tint; varying vec2 uvGlow;
        void main() {
          float d=length(uvGlow);
          gl_FragColor=vec4(tint.rgb,tint.a*pow(max(0.,1.-d),3.25));
        }`
    }));
    glow.name='晨光'; root.add(glow);
    return time => {
      dial.rotation.y = .33 + time*.18;
      crystal.rotation.y = -time*.24;
      crystal.position.y = Math.sin(time*1.3)*.018;
    };
  };

// 異高的兩翼不重複樓層窗圈。西側有實鐘與飛廊，東側以渾天儀測星。
// 所有橋、塔、黃銅鑲飾與窗燈均為實體切面，離線匯出時不依賴著色特效。
const buildBelfries = (T,model) => {
  'use strict';
  const floors=model.floors;
  if(!floors.length) return;
  const root = new T.Group();
  root.name='雲海鐘樓與觀星院';
  model.group.add(root);
  const {sin,cos,PI}=Math,TAU=2*PI;
  const dark=0x101b2d,shade=0x23334c,wall=0x495d78,marble=0x7286a1,edge=0x98aac0;
  const indigo=0x112043,blue=0x1d3357,lapis=0x2e4770,patina=0x46647d;
  const umber=0x59392c,aged=0x855538,copper=0xb77d48,gold=0xe4ac58,ivory=0xffda8e;
  const flame=0xffb757,warm=0xffdb81,white=0xfff0c9,ice=0x8ee8ff;
  const palette=new Map();
  const vec=(a,b)=>a.map((v,i)=>v+b[i]);
  const diff=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(p,t)=>p.map(v=>v*t);
  const unit=p=>mul(p,1/(Math.hypot(...p)||1));
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  const ring=(n,fn,phase=0)=>list(n,i=>fn(TAU*i/n+phase,i));
  let sx=1,cz=0;
  const face=a=>{sx=sin(a);cz=cos(a)};
  // X 沿飛橋向外，Z 為橋幅的橫向。僅在裝配時轉為塔的座標。
  function batch(name,material){
    const xyz=[],rgb=[],idx=[];
    const vertex=([x,y,z],c)=>{
      if(!palette.has(c))palette.set(c,new T.Color(c).toArray());
      xyz.push(sx*x-cz*z,y,cz*x+sx*z);
      rgb.push(...palette.get(c));
    };
    function add(a,b,c,d,color){
      const k=xyz.length/3;
      vertex(a,color);vertex(b,color);vertex(c,color);
      idx.push(k,k+1,k+2);
      if(d){vertex(d,color);idx.push(k,k+2,k+3)}
    }
    function connect(a,b,col,close=true){
      for(let i=0;i<a.length-(close?0:1);i++){
        const j=(i+1)%a.length;
        add(a[i],a[j],b[j],b[i],Array.isArray(col)?col[i%col.length]:col);
      }
    }
    function fan(a,p,col){
      for(let i=0;i<a.length;i++) add(a[i],a[(i+1)%a.length],p,null,Array.isArray(col)?col[i%col.length]:col);
    }
    function bake(){
      if (!idx.length) return;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setIndex(idx);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const mesh=new T.Mesh(g,material);
      mesh.name=name;
      root.add(mesh);
    }
    return {add,connect,fan,bake};
  }
  const opts={flatShading:true,vertexColors:true,side:T.DoubleSide};
  const stone=batch('弧拱與石柱',new T.MeshStandardMaterial({...opts,roughness:.76,metalness:.085}));
  const tile=batch('靛青琉璃瓦',new T.MeshStandardMaterial({...opts,roughness:.45,metalness:.18}));
  const metal=batch('黃銅鐘體與星輪',new T.MeshStandardMaterial({...opts,roughness:.35,metalness:.54}));
  const light=batch('蜜色窗燈與觀星石',new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));

  // 旋轉剖面可在同一圓周切換材質，無需再加一層重疊的金框。
  function lathe(x,z,n,rows,phase=0){
    let prev;
    for(const [h,r,col,mat=stone] of rows){
      if(!r && prev){mat.fan(prev,[x,h,z],col);break}
      const a=ring(n,t=>[x+r*sin(t),h,z+r*cos(t)],phase);
      if(prev)mat.connect(prev,a,col);
      prev=a;
    }
    return prev;
  }
  function beam(a,b,r,end,col,mat=metal,n=4){
    const dir=unit(diff(b,a));
    const u=unit(cross(dir,Math.abs(dir[1])>.94?[.73,0,.5]:[0,1,0]));
    const v=cross(dir,u);
    const section=(p,w)=>ring(n,t=>vec(p,vec(mul(u,w*cos(t)),mul(v,w*sin(t)))));
    const aa=section(a,r);
    if(!end)mat.fan(aa,b,col);
    else mat.connect(aa,section(b,end),col);
  }
  function finial(x,y,z,w,h){
    lathe(x,z,6,[[y,w*.43],[y+.19*h,w*.88,copper,metal],[y+.25*h,w,gold,metal],
      [y+.37*h,w*.52,ivory,metal],[y+.48*h,w*.48,flame,light],[y+h,0,gold,metal]]);
  }
  // 屋簷先向外翻，再以細長的折面收成脊尖。
  function roof(x,y,z,w,h,grand=false){
    const n=grand?10:6;
    const phase=PI/n;
    lathe(x,z,n,[
      [y-.043,w*.79],[y,w,dark],[y+.021,w,gold,metal],[y+.044,w*.912,aged,metal],
      [y+h*.122,w*.761,[blue,indigo,lapis],tile],
      [y+h*.321,w*.541,[lapis,blue,indigo],tile],
      [y+h*.334,w*.568,patina,tile],[y+h*.349,w*.552,copper,metal],
      [y+h*.717,w*.162,[blue,indigo,lapis],tile],[y+h*.761,w*.137,indigo,tile],
      [y+h*.775,w*.163,gold,metal],[y+h*.869,w*.047,lapis,tile],
      [y+h*.89,0,copper,metal]
    ],phase);
    finial(x,y+h*.81,z,w*.089,h*.208);
    if(!grand) return;
    for(let k=0;k<n;k++){
      const a=phase+k*TAU/n;
      const p=(u,v)=>[x+w*u*sin(a),y+h*v,z+w*u*cos(a)];
      beam(p(.99,.01),p(.76,.123),.014,.012,copper,metal,3);
      beam(p(.76,.123),p(.548,.333),.011,.011,k%3===1?gold:aged,metal,3);
      beam(p(.548,.333),p(.156,.735),.011,.005,k%3===1?gold:aged,metal,3);
      if(k%2===0) {
        const [xx,yy,zz]=p(.956,0);
        finial(xx,yy,zz,w*.042,h*.117);
      }
    }
  }
  function lancets(x,y,z,r,h,n,brite=false){
    const rad=r*cos(PI/n),u=sin(PI/n)*r*.625;
    for(let k=0;k<n;k++) {
      const a=k*TAU/n;
      const p=(d,dy,f)=>[x+sin(a)*(rad+f)+d*cos(a),y+dy*h,z+cos(a)*(rad+f)-d*sin(a)];
      const arch=(w,fall,front)=>[
        p(-w,.034,front),p(w,.034,front),p(w,.691-fall,front),p(.72*w,.838-fall,front),
        p(0,1-fall,front),p(-.72*w,.838-fall,front),p(-w,.691-fall,front)
      ];
      const outer=arch(u,0,.004),rim=arch(u*.78,.069,.022),pane=arch(u*.724,.091,.006);
      stone.connect(outer,rim,[wall,marble,edge,marble,edge,marble,wall]);
      metal.connect(rim,pane,[umber,copper,aged,gold,copper,aged]);
      const c=k%4===1&&!brite?dark:brite?white:k%3===2?warm:flame;
      for(let j=1;j<pane.length-1;j++)light.add(pane[0],pane[j],pane[j+1],null,c);
      stone.add(p(-u*.069,.034,.024),p(u*.069,.034,.024),p(u*.069,.879,.024),p(-u*.069,.879,.024),shade);
      stone.add(p(-u*.752,.525,.024),p(u*.752,.525,.024),p(u*.752,.585,.024),p(-u*.752,.585,.024),dark);
    }
  }
  function lantern(x,y,z,w,h){
    lathe(x,z,6,[[y,w],[y+h*.408,w*.768,[wall,shade,wall,marble]],
      [y+h*.44,w*.932,marble],[y+h*.51,w*.83,gold,metal],
      [y+h*.76,w*.78,warm,light],[y+h*.803,w,aged,metal],[y+h*.893,w*.73,indigo,tile]]);
    for(let i=0;i<6;i+=2){
      const a=TAU*i/6;
      beam([x+w*.83*sin(a),y+h*.49,z+w*.83*cos(a)],[x+w*.78*sin(a),y+h*.78,z+w*.78*cos(a)],w*.087,w*.087,shade,stone);
    }
    finial(x,y+h*.85,z,w*.47,h*.32);
  }

  // 彎月形拱橋。面板依兩端地坪標高放樣，橋腹沿兩條拱線挖空。
  // 兩側肋骨從橋背延伸至橋墩，不在光廊內放置透明平面。
  function skyway(x0,x1,y,z,dy,bulge,depth,width,royal){
    const L=x1-x0, n=royal?18:12;
    const route=(t,off=0,dz=0)=>[x0+L*t,y+dy*t+4*t*(1-t)*bulge+off,z*t+dz];
    const vault=t=>-depth*(1-Math.sqrt(Math.max(0,1-(2*t-1)**2)))-.144;
    const beamWidth=width*.75;
    let prev,arc,lower;
    for(let j=0;j<=n;j++){
      const t=j/n, d=vault(t);
      const deck=[route(t,0,-width),route(t,0,width),route(t,-.076,width),route(t,-.104,width*.86),
        route(t,-.104,-width*.86),route(t,-.076,-width)];
      const ribs=[-1,1].map(side=>{
        const sideLine=(h,dz)=>route(t,h,side*(beamWidth+dz));
        return [sideLine(d,.053),sideLine(d,.003),sideLine(d-.062,-.003),sideLine(d-.104,.036),sideLine(d-.053,.076)];
      });
      const line=route(t,d-.24,0);
      if(j){
        stone.connect(prev,deck,[wall,shade,marble,dark,marble,shade]);
        for(let k=0;k<2;k++) {
          const side=k?1:-1;
          const before=(j-1)/n;
          stone.connect(arc[k],ribs[k],[wall,dark,shade,wall,marble]);
          metal.add(arc[k][4],ribs[k][4],ribs[k][0],arc[k][0],j%4?copper:ivory);
          const ribbon=(u,h)=>route(u,h,side*(width+.003));
          metal.add(ribbon(before,-.047),ribbon(t,-.047),ribbon(t,-.019),ribbon(before,-.019),copper);
          if(royal) light.add(ribbon(before,-.014),ribbon(t,-.014),ribbon(t,-.005),ribbon(before,-.005),flame);
          beam(route(before,.143,side*(width-.023)),route(t,.143,side*(width-.023)),.013,.013,ivory,metal,4);
          if(j%2===0 || t===1) {
            const p=route(t,0,side*(width-.023));
            beam(p,vec(p,[0,.167,0]),.021,.017,wall,stone);
            if(royal && j%6===0) lantern(...p,.049,.32);
            if(d<-.173)beam(ribs[k][0],route(t,-.084,side*beamWidth),.028,.021,wall,stone);
          }
        }
        if(royal)beam(lower,line,.022,.022,gold,metal);
      }
      if(royal && j%3===0) {
        beam(line,ribs[0][3],.016,.021,copper,metal);
        beam(line,ribs[1][3],.016,.021,copper,metal);
      }
      prev=deck;arc=ribs;lower=line;
    }
    // 直紋鑲嵌，把橋面分成中央深色石板和兩條金邊。
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n;
      for(const k of [-1,1]){
        const u=k*width*.54;
        metal.add(route(a,.004,u-.008),route(b,.004,u-.008),route(b,.004,u+.008),route(a,.004,u+.008),gold);
      }
    }
  }

  // 西側鐘身由鐘耳、腰節、音唇與內壁一次旋成，鐘口下方留出鐘舌。
  function bell(x,y,z,k) {
    const h=v=>y+v*k;
    lathe(x,z,20,[
      [h(.063),.181],[h(.009),.194,umber,metal],[h(0),.26,aged,metal],
      [h(.034),.276,ivory,metal],[h(.071),.27,gold,metal],[h(.116),.224,copper,metal],
      [h(.189),.197,aged,metal],[h(.241),.175,gold,metal],
      [h(.317),.163,[aged,copper,gold,copper],metal],[h(.547),.126,copper,metal],
      [h(.576),.135,gold,metal],[h(.615),.104,ivory,metal],[h(.654),.049,copper,metal],
      [h(.735),.037,aged,metal],[h(.75),0,ivory,metal]
    ]);
    lathe(x,z,8,[[h(-.134),.008],[h(-.091),.053,aged,metal],[h(-.064),.053,ivory,metal],
      [h(-.024),.024,gold,metal],[h(.26),.034,umber,metal]]);
    beam([x-.376,h(.686),z],[x+.376,h(.686),z],.047,.047,shade,stone,6);
    for(let i=0;i<12;i++) {
      const a=i*TAU/12,p=(u,v,d)=>[x+sin(a+u)*d,h(v),z+cos(a+u)*d];
      metal.add(p(0,.48,.153),p(-.134,.365,.164),p(0,.264,.181),p(.134,.365,.164),ivory);
    }
  }
  function astrolabe(x,y,z) {
    const point=(a,h,r)=>[x+cos(a)*r,y+h,z+sin(a)*r];
    // 鉚釘對準兩道相交的天球環。單獨的琥珀小行星沿黃道設置。
    for(const [tilt,yaw,r,col] of [[1.26,.263,.337,gold],[.464,-.548,.359,copper],[-1.473,-1.016,.313,ivory]]) {
      const mapped=(a,b,d)=>{
        const u=cos(a)*d,v=sin(a)*d*cos(tilt)-b*sin(tilt),h=sin(a)*d*sin(tilt)+b*cos(tilt);
        return [x+u*cos(yaw)+v*sin(yaw),y+1.55*h,z-u*sin(yaw)+v*cos(yaw)];
      };
      let prev;
      for(let i=0;i<=32;i++) {
        const a=i*TAU/32;
        const row=[mapped(a,-.015,r-.012),mapped(a,.015,r-.012),mapped(a,.015,r+.012),mapped(a,-.015,r+.012)];
        if(i)metal.connect(prev,row,[aged,ivory,i%4===0?ivory:col,copper]);
        if(i%8===1){
          const q=mapped(a,0,r);
          lathe(q[0],q[2],6,[[q[1]-.053,.003],[q[1],.034,warm,light],[q[1]+.053,0,ivory,metal]]);
        }
        prev=row;
      }
    }
    beam(point(0,-.66,0),point(0,.66,0),.019,.019,aged,metal,6);
    lathe(x,z,10,[[y-.248,.009],[y-.101,.114,0xff9f39,light],
      [y,.14,flame,light],[y+.095,.108,white,light],[y+.235,0,warm,light]]);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      beam(point(a,0,.126),point(a,0,.202),.016,0,ivory,metal);
    }
  }
  // 由八道折面懸垂到金屬蓮瓣底座，尖端朝下，寶石嵌在尖端前的狹縫。
  function pendant(x,y,z,r,len) {
    const a=PI/8;
    const u=(t,m,c,b)=>[y+len*t,r*m,c,b];
    lathe(x,z,8,[
      u(-1,.013),u(-.879,.115,copper,metal),u(-.854,.128,gold,metal),
      u(-.798,.093,warm,light),u(-.756,.175,aged,metal),
      u(-.432,.47,[indigo,blue,lapis,blue],tile),u(-.381,.568,patina,tile),
      u(-.336,.536,copper,metal),u(-.304,.672,gold,metal),
      u(-.117,.83,[shade,wall,dark,shade]),u(-.092,1.04,marble),u(-.041,1.145,aged,metal),
      u(-.026,1.135,gold,metal),u(0,1.069,wall),u(.009,.62,marble)
    ],a);
    for(let i=0;i<8;i++){
      const t=i*PI/4+a;
      beam([x+sin(t)*r*.536,y-len*.384,z+cos(t)*r*.536],
           [x+sin(t)*r*.147,y-len*.76,z+cos(t)*r*.147],r*.034,r*.013,copper,metal,3);
    }
  }
  function chapel(x,y,z,r,h) {
    const u=(t,d,c,b)=>[y+t*h,r*d,c,b];
    lathe(x,z,8,[
      u(-.012,1),u(.054,1.07,shade),u(.072,1.106,copper,metal),
      u(.09,.952,wall),u(.268,.909,[marble,wall,shade,wall]),u(.319,1.084,wall),
      u(.339,1.036,ivory,metal),u(.358,.964,aged,metal),u(.54,.964,shade),u(.563,1.069,wall)
    ],PI/8);
    lancets(x,y+h*.364,z,r*.965,h*.163,8);
    roof(x,y+h*.56,z,r*1.21,h*.493);
  }
  // 兩側懸廊的長扶壁向外鼓出，側塔不直接貼在主樓上。
  function outrigger(x,y,z,r,side,dx,dz,height) {
    const xx=x+dx, zz=z+side*dz;
    const p=(t,offset)=>[x+dx*t,y+.88*t*t-.45+offset,z+side*(r*.56+(dz-r*.56)*t)];
    for(let i=0;i<6;i++) {
      beam(p(i/6,0),p((i+1)/6,0),.067,.067,wall,stone);
      beam(p(i/6,.085),p((i+1)/6,.085),.022,.022,copper,metal);
    }
    const cap=y+.65;
    pendant(xx,cap,zz,.188,.891);
    chapel(xx,cap,zz,.155,height);
    beam([x,y+1.61,z+side*r*.626],[xx,cap+height*.225,zz],.069,.06,marble,stone,5);
  }
  // 和尖塔輪廓相反的小垂旗；每片旗布以兩道褶線折出亮暗。
  function pennant(x,y,z,side,w,h) {
    beam([x-w*.707,y,z],[x+w*.707,y,z],.019,.019,gold,metal,5);
    const at=(u,v)=>[x+w*(u-.5+.094*sin(v*3)),y-v*h*(1-.512*Math.abs(u-.5)),z+side*(.042*sin(10*u+3.1*v)+.02*v)];
    for(let a=0;a<7;a++)for(let b=0;b<7;b++){
      const c=a===0||a===6||b===6 ? gold:[0x214479,0x32669a,0x192f59][a%3];
      tile.add(at(a/7,b/7),at((a+1)/7,b/7),at((a+1)/7,(b+1)/7),at(a/7,(b+1)/7),c);
    }
    const q=(u,v)=>[x+u*w,y-v*h,z+side*.061];
    metal.add(q(0,.13),q(.175,.307),q(.021,.659),q(-.175,.307),ivory);
  }
  function lighthouse(angle,floor,reach,offset,h,star) {
    if(!floors[floor] || !floors[floor+5]) return;
    face(angle);
    const origin=floors[floor].radius;
    const x=origin+reach,y=floors[floor].group.position.y+.165,z=offset;
    const r=star?.414:.461;
    const upperY=floors[floor+5].group.position.y+.15;
    const chamber=upperY+.286, belfryTop=chamber+(star?1.356:1.21);
    // 下橋厚重、上橋纖細且稍向側面偏移；兩者之間保留完整的透空拱洞。
    skyway(origin-.045,x,y,offset,0,.123,1.012,.182,true);
    skyway(floors[floor+5].radius-.023,x,upperY,offset,.021,.209,.586,.114,false);
    pendant(x,y,z,r*1.229,star?1.516:1.874);
    const bands=(v,d,c,b)=>[y+v,r*d,c,b];
    lathe(x,z,10,[
      bands(-.03,1.06),bands(.066,1.075,dark),bands(.135,.933,edge),
      bands(.165,.81,gold,metal),bands(.759,.81,[wall,shade,marble,wall,shade]),
      bands(.824,.778,marble),bands(.841,.811,ivory,metal),bands(.862,.809,aged,metal),
      bands(.934,.651,shade),bands(1.667,.624,[shade,wall,wall]),
      bands(1.892,.812,edge),bands(1.926,.844,gold,metal),
      [upperY-.088,r*.84,shade],[upperY-.042,r*1.015,wall],
      [upperY,r*1.155,copper,metal],[upperY+.039,r*1.168,ivory,metal],
      [upperY+.081,r*1.081,marble],[chamber-.072,r,wall],
      [chamber-.055,r*1.085,copper,metal],[chamber-.024,r*1.05,flame,light],
      [chamber,r*.95,aged,metal],[chamber,0,dark]
    ],PI/10);
    lancets(x,y+.206,z,r*.812,.494,10);
    lancets(x,y+1.968,z,r*.857,.457,10,true);
    for(let k=0;k<10;k++) {
      const t=k*PI/5+PI/10;
      beam([x+sin(t)*r*.724,y+.822,z+cos(t)*r*.724],
           [x+sin(t)*r*.78,y+1.91,z+cos(t)*r*.78],.034,.041,marble,stone,5);
    }
    // 中空鐘亭讓天空穿過六道細柱，從塔的另一面仍能看見大鐘和天球。
    const count=star?4:6;
    const columns=ring(count,a=>[x+sin(a)*r*.968,chamber,z+cos(a)*r*.968],PI/count);
    for(let j=0;j<count;j++) {
      const [u,v,w]=columns[j];
      const q=columns[(j+1)%count];
      lathe(u,w,6,[[v,.082],[v+.112,.061,wall],[v+.143,.066,ivory,metal],
        [belfryTop-.199,.042,[marble,wall,shade]],[belfryTop-.161,.063,aged,metal],
        [belfryTop-.148,.067,gold,metal],[belfryTop,.095,wall]]);
      const spring=t=>[u+(q[0]-u)*t,belfryTop-.222+.202*2*Math.sqrt(t*(1-t)),w+(q[2]-w)*t];
      for(let i=0;i<6;i++)beam(spring(i/6),spring((i+1)/6),.027,.027,i%2?gold:copper,metal);
      const outside=d=>[x+(u-x)*d,0,z+(w-z)*d];
      const p=outside(1.19);
      finial(p[0],upperY+.061,p[2],.039,.354);
    }
    if(star)astrolabe(x,chamber+.661,z);
    else bell(x,chamber+.273,z,1.353);
    lathe(x,z,10,[[belfryTop-.058,r*1.12],[belfryTop-.034,r*1.086,aged,metal],
      [belfryTop-.011,r*1.17,warm,light],[belfryTop+.038,r*1.262,marble],[belfryTop+.065,r*1.189,copper,metal]]);
    stone.fan(ring(10,a=>[x+r*1.115*sin(a),belfryTop-.052,z+r*1.115*cos(a)]),[x,belfryTop-.056,z],dark);
    roof(x,belfryTop+.083,z,r*1.37,h,true);
    for(let side of [-1,1]) {
      const p=side*(star?1:-1);
      outrigger(x,y,z,r,side,p>0?.432:-.631,r*1.6,p>0?3.295:2.269);
      pennant(x,y+1.58,z+side*(r+.02),side,.246,.973);
    }
  }

  // 一座半開的燈臺與一座高低錯落的雙尖屋，從側面補足天際線。
  function annex(angle,floor,reach,h,pair) {
    if(!floors[floor])return;
    face(angle);
    const r=floors[floor].radius,x=r+reach,y=floors[floor].group.position.y+.187;
    skyway(r-.079,x,y,0,0,.156,.729,.123,false);
    pendant(x,y,0,.386,1.16);
    if(pair) {
      chapel(x,y,0,.281,h);
      chapel(x-.227,y+.05,.347,.143,h*.726);
      for(const side of [-1,1]) {
        beam([x-.069,y+.248,side*.189],[x+.289,y+.57,side*.203],.052,.053,wall,stone);
        pendant(x+.253,y+.604,side*.178,.115,.488);
        roof(x+.253,y+.649,side*.178,.111,h*.321);
      }
    } else {
      const a=y+h*.435,b=a+h*.194;
      lathe(x,0,8,[[y,.311],[y+.067,.287,marble],[y+.103,.255,gold,metal],
        [a-.19,.211,[wall,shade,marble,wall]],[a-.082,.314,edge],[a,.301,copper,metal],[a,0,wall]]);
      lancets(x,y+.208,0,.25,.564,8);
      for(let i=0;i<6;i++) {
        const t=i*TAU/6+PI/6;
        beam([x+sin(t)*.284,a,cos(t)*.284],[x+sin(t)*.226,b,cos(t)*.226],.047,.026,wall,stone,5);
      }
      lathe(x,0,8,[[a,.038],[a+.12,.088,gold,metal],[a+.235,.121,flame,light],
        [b-.112,.062,warm,light],[b-.071,0,white,light]]);
      roof(x,b,0,.303,h*.465,true);
    }
  }
  lighthouse(-1.275,9,1.891,-.068,2.695,false);
  lighthouse(1.815,19,1.683,.056,2.177,true);
  annex(1.354,9,1.681,3.123,true);
  annex(-1.881,19,1.236,3.22,false);
  for(const section of [stone,tile,metal,light])section.bake();
  return root;
};

  // 天幕只畫在高塔的透明畫布底下。沿用原相機的視窗偏移，手機換行時仍對準塔心。
  function backdrop(canvas, view) {
    const w=view.fullWidth, h=view.fullHeight;
    const x=w/2-view.offsetX, y=h/2-view.offsetY;
    const tall=h>1050;
    const skyH=Math.max(w*941/1672,tall?950:h*1.04);
    const skyW=skyH*1672/941;
    const left=Math.min(0,Math.max(w-skyW,x-.666*skyW));
    const top=y-skyH*.48;
    const width=Math.min(604,w*.98);
    const sky='url("tower-sky.webp") '+left+'px '+top+'px / '+skyW+'px '+skyH+'px no-repeat';
    const center=x+'px '+y+'px';
    const shade='radial-gradient(ellipse '+(w<680?425:655)+'px 480px at '+center+', #00102914 12%, #03102738 50%, #030b20b8 86%, #060e22 99%)';
    const edge='linear-gradient(180deg,#040a1db8,transparent 24%,transparent 65%,#060914 100%)';
    const arc='radial-gradient(circle at '+center+',transparent '+(width*.47-1)+'px,#ffe0a256 '+(width*.47-.5)+'px,transparent '+(width*.47+.6)+'px,transparent '+(width*.49-1)+'px,#ffe0a239 '+(width*.49-.5)+'px,transparent '+(width*.49+.6)+'px)';
    // 戰報每次更新都會還原行內樣式，背景規則只綁在這張畫布。
    const doc=canvas.ownerDocument;
    let styles=doc.getElementById('tower-sky-styles');
    if(!styles){
      styles=doc.createElement('style');
      styles.id='tower-sky-styles';
      doc.head.appendChild(styles);
    }
    canvas.setAttribute('data-tower-sky','');
    const dark='radial-gradient(ellipse 480px 235px at '+center+',#020b23a8 30%,transparent 100%)';
    const base=[arc,shade,edge,sky,'#060e22'].join(',');
    styles.textContent='canvas[data-tower-sky]{background:'+base+'}'+
      'canvas[data-tower-sky][data-open-floor]{background:'+dark+','+base+'}';
  }

  return function buildTowerModel(T, opts) {
    const model=makeCity(T,opts);
    const {group,floors}=model;
    if(!floors.length) return model;
    const tickHarbor=buildHarbor(T,model), tickCrown=buildCrown(T,model);
    const wings=buildBelfries(T,model);
    const crown=group.getObjectByName('曙光聖堂'), port=group.getObjectByName('浮空下城');
    group.scale.set(1.43,1,1.43);
    group.rotation.y=-.21;
    // 在懸岩下方留下幾粒落星，讓遠景下緣與樓層操作列保有距離。
    const cinders=[];
    for(let i=0;i<64;i++){
      const radius=1.8+(i*0.721%1)*2.85,angle=i*2.4;
      cinders.push(Math.sin(angle)*radius,-5.9-6.15*Math.pow(i/63,2),Math.cos(angle)*radius);
    }
    const glow=new T.BufferGeometry();
    glow.setAttribute('position',new T.Float32BufferAttribute(cinders,3));
    const ash=new T.Points(glow,new T.PointsMaterial({color:0xffc179,transparent:true,opacity:.67,size:.095,depthWrite:false,blending:T.AdditiveBlending}));
    ash.name='岩脈火星';
    group.add(ash);
    const status={clear:0xffe14a,escape:0xff3358,none:0x6f7896};
    floors.forEach(({group:tier,rim,windowPoints:span},i)=>{
      rim.material.color.setHex(status[opts.floors[i].state] ?? status.none);
      rim.scale.y=.042;
            const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(span,3));
      const material = new T.ShaderMaterial({
        transparent:true, depthWrite:false, blending:T.AdditiveBlending,
        uniforms:{scale:{value:1}},
        vertexShader:`uniform float scale; void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(scale/-p.z,2.,72.);
        }`,
        fragmentShader:`void main(){
          vec2 p=(gl_PointCoord-.5)*vec2(2.,1.36); float r=length(p);
          float a=exp(-3.85*r)*.49;
          gl_FragColor=vec4(1.,.48+.44*a,.07+.33*a,a);
        }`,
      });
      tier.add(new T.Points(g,material));
      floors[i].lamps = material;

    });
    // 鍍層及迎光面僅套用在塔的材質，保留場上角色和道具原來的燈光。
        const coated=new Set();
    group.traverse(node=>{
      if (!node.isMesh || node.material.visible===false || node.material.transparent || node.material.isMeshBasicMaterial || coated.has(node.material))return;
      const mat=node.material;
      coated.add(mat);
      const prev=mat.onBeforeCompile.bind(mat);
      const cache=mat.customProgramCacheKey();
      mat.customProgramCacheKey=()=>cache+'-aerial';
      mat.onBeforeCompile=(sh,renderer)=>{
        prev(sh,renderer);
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 ray=normalize(vViewPosition);
          float facing=abs(dot(normal,ray));
          float edgeGlow=pow(1.-clamp(facing,0.,1.),3.);
          float sunSide=smoothstep(-.02,.135,-ray.x);
          float distant=smoothstep(6.,46.,vViewPosition.z);
          vec3 bloom=vec3(1.,.55,.20)*sunSide*sunSide;
          outgoingLight+=edgeGlow*(.065+vec3(.045,.11,.21)+bloom*.61)*(.4+distant*.6);
          outgoingLight+=distant*(.093*bloom+vec3(.005,.011,.023));
          #include <opaque_fragment>`);
      };
    });

    const still=typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function attach() {
      const tower=group.parent, world=tower?.parent;
      if(!world?.isScene)return;
      group.removeEventListener('added',attach);
          const vapour=new T.ShaderMaterial({
      uniforms:{phase:{value:0},strength:{value:1}},
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 uv0;
        void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 uv0;
      uniform float phase,strength;
      float hash21(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      float layer(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
        return mix(mix(hash21(a),hash21(a+vec2(1.,0.)),b.x),mix(hash21(a+vec2(0.,1.)),hash21(a+1.),b.x),b.y);}
      void main(){
        vec2 p=uv0*vec2(9.,4.);p.x+=phase;
        float n=layer(p)*.52+layer(p*2.12)*.24+layer(p*4.52)*.16+layer(p*8.93)*.08;
        float y=uv0.y+.24*(n-.5)+.045*sin(p.x*1.65);
        float band=exp(-55.*pow(abs(y-.56),2.))*.82+exp(-260.*pow(abs(y-.24+.22*uv0.x),2.))*.39;
        float fog=smoothstep(.14,.73,n)*band*smoothstep(0.,.19,uv0.x)*smoothstep(0.,.24,1.-uv0.x);
        vec3 rgb=mix(vec3(.33,.49,.72),vec3(.98,.81,.72),smoothstep(.42,.98,uv0.x));
        gl_FragColor=vec4(rgb+.24*(n-.5),fog*strength);
      }`
    });
    const wisp=new T.Mesh(new T.PlaneGeometry(26,3.45),vapour);
    wisp.position.set(0,-3.48,7.5);wisp.rotation.z=.044; wisp.renderOrder=3;world.add(wisp);

      let arena, previousCut=-2, opened=null;
      const selected=new T.Color(0xffffff);
      const priorUpdate=group.updateMatrixWorld;
      group.updateMatrixWorld=function(force) {
        if(!arena) arena=tower.children.find(obj=>obj!==group && obj.isGroup);
        const open=!!arena?.visible, zoom=open?arena.scale.x:0;
        const last=floors.length-1;
        const cut=open?floors.findIndex(fl=>fl.rim.material.color.equals(selected)):-1;
        // 頂層沒有更高的樓板，單獨升起聖堂，讓出原有的戰鬥空間。
        crown.position.y=cut===last?zoom*4.6:0;
        const width=1.43-.416*zoom;
        group.scale.set(width,1,width);
        // 跨層天橋隨上方支點一起展開，分層時讓出頭目的活動範圍。
        const unfold=floors[Math.min(24,last)].group.scale.y;
        wings.visible=!open && unfold>.01;
        wings.scale.setScalar(unfold);
        floors.forEach(({group:tier,lamps})=>{lamps.visible=tier.scale.y>.45;});
        port.visible=cut<0 || cut>5;
        if(previousCut!==cut){
          for(const [i,fl] of floors.entries()){
            const close=cut>=0 && i>=cut-2 && i<=cut+2;
            for(const item of fl.group.children){
              if(item.userData.core!=null) item.geometry.setDrawRange(0,close?item.userData.core:Infinity);
            }
          }
          previousCut=cut;
        }
        const t=still?0:performance.now()*.001;
        tickHarbor(t);tickCrown(t);
        vapour.uniforms.phase.value=t*.036;
        vapour.uniforms.strength.value=.65*(1-zoom);
        priorUpdate.call(this,force);
      };
      let ready=false, layout='';
      const priorDraw=world.onBeforeRender;
      world.onBeforeRender=function(renderer,scene,camera){
        priorDraw.apply(this,arguments);
        if(!ready){
          // 新雲海已包含遠方浮島。只隱藏舊場景獨立的雲團與遠島，保留粒子及整個戰場。
          for(const item of world.children){
            if(item.isGroup && item!==tower && item.userData.a0!=null && item.userData.r!=null) item.visible=false;
          }
          ready=true;
        }
        if(opened!==!!arena?.visible){
          opened=!!arena?.visible;
          renderer.domElement.toggleAttribute('data-open-floor',opened);
        }
        const view=camera.view;
        if(!view?.enabled) return;
        const size=[view.fullWidth,view.fullHeight,view.offsetX,view.offsetY,renderer.getPixelRatio()].join('/');
        if(size===layout)return;
        layout=size;
        backdrop(renderer.domElement,view);
        const scale=Math.min(view.fullHeight*.64,715)*renderer.getPixelRatio();
        for(const fl of floors)fl.lamps.uniforms.scale.value=scale;
      };
    }
    group.addEventListener('added',attach);
    return model;
  };

})();
