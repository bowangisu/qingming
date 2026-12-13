import {chapters} from './letter.js';
// Fictional errands, kept distinct from the scroll's historical annotations.
export const places=['road','willow','grain','bridge','gate','tavern','end'];
export const names=['Charcoal road','Willow path','Grain landing','Rainbow Bridge','City gate','Sun tavern','Dr. Zhao’s well'];
export const residents=['driver','walker-3','talker-2','deck-1','traveller-2','shop-man','well-1'];
export const roles=['Drover','Wayfarer','Tally keeper','Boatman','Caravan hand','Innkeeper','Water carrier'];
export const tales=[
  {title:'Two halves of a tally',seal:'契',stages:[
    [0,'Take the delivery','Carry the split tally','The inn needs charcoal before supper. Take half this tally. Ask the wayfarer under the willows who has the other half.'],
    [1,'Ask about the tally','Show the birch tally','See the notch by my thumb? The man counting grain cut it. He keeps the matching half beside his sacks.'],
    [2,'Match the two halves','Fit the pieces together','A perfect fit. Tie this red thread round the pieces. The caravan at the city gate can carry the charcoal.'],
    [3,'Find a safe crossing','Ask about the carts','Let the grain boat through first. Then take the tally over the arch. Look for the camel train outside the gate.'],
    [4,'Choose a carrier','Send it by pack animal','I’ll split the load between two animals. Tell the innkeeper to look for the red thread on the first pack.',
      'Wait for a cart','I’ll keep the sacks dry under the cart cover. Give the innkeeper both halves so she can claim the load.'],
    [5,'Settle the delivery','Hand over the tally','There’s your red thread! Take two coins. With this charcoal I can keep the broth hot till the lamps are lit.',
      null,'Both halves, and not a sack damp. Here are two coins. The cart arrived just in time for supper.']
  ]},
  {title:'Who saved the boat?',seal:'舟',stages:[
    [3,'Hear the boatman','Who saved the boat?','Everyone points at the deck. I saw a rope drop from the rail. Ask the caravan hand who was up there.'],
    [4,'Find another witness','Ask who held the rope','I caught the end. But the people on the boat had already lowered the mast. Which part will you tell at the tavern?'],
    [5,'Choose the version to tell','Credit the bridge crowd','A hundred hands on one rope! Tell the water carrier by the well. He was watching from the bank.',
      'Credit the boat crew','A low mast and a quick turn! Ask the water carrier by the well. He could see the whole arch.'],
    [6,'Hear the last witness','Tell the rope story','A rope can steady a boat, but it cannot lower a mast. Remember the crew too. Here’s a coin for bringing me the news.',
      'Tell the mast story','A low mast was only half the trick. That rope kept her straight in the current. Here’s a coin for the tale.']
  ]}
];
export function storyScripts(scripts) {
  chapters.forEach(({line},i)=>{scripts[roles[i]].brush=line});
  tales.forEach(({stages},i)=>stages.forEach(([place,,,line,,alt],j)=>{
    const lines=scripts[roles[place]],key='tale'+i+'-'+j;
    lines[key]=line;
    if(alt) lines[key+'b']=alt;
  }));
}

export function journal(save,changed) {
  const current=i=>tales[i].stages[save.steps[i]];
  return {
    current,
    menu(place,person,option,respond) {
      if(person.npc!==residents[place]) return;
      tales.forEach(({stages},i)=>{
        const step=current(i);
        if(step?.[0]!==place) return;
        const choose=branch=>{
          if(current(i)!==step) return;
          if(step[4] && save.steps[i]<stages.length-1) save.branch[i]=branch;
          const done=++save.steps[i]===stages.length;
          if(done) save.coins+=i===0?2:1;
          changed(i,done);
          respond(save.branch[i] && step[5] || step[3],current(i)?.[0]);
        };
        const ending=save.steps[i]===stages.length-1;
        if(!ending || !step[4] || !save.branch[i]) option(step[2],()=>choose(false),true);
        if(step[4] && (!ending || save.branch[i])) option(step[4],()=>choose(true),true);
      });
    }
  };
}
