// Standing behind the counter, facing the lane. Keep the visitor stop
// far enough forward for the porter's two baskets to clear the table.
export const teaStall={
  district:'tavern', id:'tea-host', table:[4056,245,-.25,.92],
  host:[4052,302,-1.82], approach:[4014,154], parasol:[4109,285,1.28]
};

// One set of cue names for the captions, offline renderer and player.
export const teaHost='Tavern Street tea host';
export const teaNarration={
  welcome:'Come closer. Watch how a little tea becomes a bowl of snow.',
  grind:'Roll the broken tea cake to a fine powder.',
  warm:'A warm bowl keeps the foam from fading too quickly.',
  sift:'Only the finest powder passes through the sieve.',
  paste:'A little hot water first. Work the powder into a smooth paste.',
  whisk:'Whisk with short strokes. See the white foam against the dark glaze.',
  serve:'Look at the rim. A fine foam holds to the sides of the bowl.',
  enjoy:'The bowl is yours.',
  practice:'Swipe back and forth, tap Whisk, or press Space to build the foam.',
  winning:'Fine foam holds at the rim. A winning bowl!',
  broken:'The foam has broken at the rim. Try quicker, shorter strokes.',
};

// A single delivery on Rainbow Bridge. The two endpoints are fixed figures
// from the scroll, so neither can disappear at the end of a walking loop.
export const seller='deck-5', boatman='deck-1';

export const teaLines={
  flask:'I can smell the tea from here. Did you manage to keep it upright on that slope?',
  thanks:'That tea did me good. Have you seen the bowmen at work yet?',
  ready:'The boatman sent you? His flask is ready. Would you like a bowl for yourself?',
  lid:'Mind the lid! He’s downhill, by the other rail.',
  ask:'Look for the plum robe and straw hat by the opposite rail farther up the arch. Would you bring back my tea? I’ve paid already.',
  taste:'Here, warm your hands on the bowl. A little bitter at first, then sweet as you swallow.',
  carry:'I’ve tucked a lidded flask into your basket. Take it down to the boatman in the straw hat. He’ll give you a coin for the trouble.',
  coin:'Still hot! Here’s a coin for your climb. Stay a moment and watch us bring her through the arch.',
};

export function teaRound(scene,walk,sound,trip) {
  const state=trip.save;
  const onBridge=scene==='bridge';
  const route=document.getElementById('errand');
  const purse=document.getElementById('purse');
  const destination=()=>!onBridge ? null : state.stage==='out' ? seller : state.stage==='back' ? boatman : null;
  const name=()=>state.stage==='back'?'boatman':'tea seller';
  function guide(){
    if(destination()) walk(destination());
  }
  route.onclick=guide;
  return {
    get target(){return destination()},
    get carrying(){return state.stage==='back'},
    greeting(id) {
      if(!onBridge) return;
      if(id===boatman && state.stage==='back') return teaLines.flask;
      if(id===boatman && state.stage==='done') return teaLines.thanks;
      if(id===seller && state.stage==='out') return teaLines.ready;
      if(id===seller && state.stage==='back') return teaLines.lid;
    },
    update(show,near) {
      route.hidden=!show || !destination() || near===destination();
      if(!route.hidden) {
        const label=state.stage==='back'?'Tea in basket · Walk to boatman':'Walk to tea seller';
        if(route.textContent!==label) route.textContent=label;
      }
    },
    menu(person,role,option,respond,end) {
      const tea=role==='Tea seller'||role==='Innkeeper'||role==='Street vendor';
      const recipient=onBridge && person.npc===boatman;
      purse.hidden=!tea && !recipient;
      purse.textContent=state.coins+(state.coins===1?' coin':' coins')+(state.stage==='back'?' · Tea in basket':'');
      const go=()=>{end();guide()};
      if(recipient && state.stage==='idle') {
        option('Find the tea seller',()=>{
          state.stage='out';
          trip.persist();
          respond(teaLines.ask);
        });
      }
      if(tea && !state.tasted && state.coins>0) {
        option('Buy tea · 1 coin',()=>{
          state.coins--; state.tasted=true; person.cup=true;
          sound('pour',person.pos);
          trip.persist();
          respond(teaLines.taste);
        });
      }
      if(onBridge && person.npc===seller && (state.stage==='idle'||state.stage==='out')) {
        option('Carry tea to the boatman',()=>{
          state.stage='back'; person.cup=true;
          sound('pour',person.pos);
          trip.persist();
          respond(teaLines.carry);
        });
      }
      if(recipient && state.stage==='back') {
        option('Deliver the tea',()=>{
          state.stage='done'; state.coins++; person.cup=true;
          sound('coin',person.pos);
          trip.persist();
          respond(teaLines.coin);
        });
      }
      if(destination() && person.npc!==destination()) option('Walk to '+name(),go);
    }
  };
}
