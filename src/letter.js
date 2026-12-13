// Fictional family story. Each crop is [left, top, width] in the master scan,
// with a 5:3 aspect ratio. Targets are percentage rectangles within the crop.
export const chapters=[
  {
    seal:'驢', landmark:'Pack train', title:'The last donkey', crop:[36000,480,1080],
    line:'Old Shen made that brush case for his daughter, Mei. She left us a map with no words. Start with the last donkey in my train, just ahead of me.',
    task:'Tap the last laden donkey, the one closest to the drover.',
    target:[62,54,73,73], hint:'Follow the animals to the right, past the forked tree.',
    found:'A charcoal smudge on the case matches the loads. Old Shen used to scold Mei for drawing with his best charcoal. The next mark shows a chair among willow branches.'
  },
  {
    seal:'柳', landmark:'Sedan chair', title:'A roof that walks', crop:[30400,110,900],
    line:'Mei drew my chair before the bearers had even put it down. See if you can find it among the willows. It has a little roof, just like a house.',
    task:'Find the enclosed chair carried on poles.',
    target:[47,54,62,88], hint:'Look below the horse, to the right of the willow trunks.',
    found:'Mei traded that sketch for a ride to the landing. On the back she drew a row of bulging sacks. Someone there must remember her.'
  },
  {
    seal:'糧', landmark:'Grain sacks', title:'Paid in grain', crop:[27300,590,1600],
    line:'She painted numbers on the loads for me. I paid her in grain. Look across the plank from the boats. Can you spot the pile she counted?',
    task:'Find the sacks waiting on the bank.',
    target:[40,22,65,39], hint:'Look above the sloping gangplank, by the men bending down.',
    found:'One sack bears a charcoal arch. Mei spent the last of her grain on a place aboard a boat bound for Rainbow Bridge.'
  },
  {
    seal:'虹', landmark:'Rainbow Bridge', title:'Two sides of a rescue', crop:[18780,60,1800],
    line:'The mast nearly struck the arch. Mei tried to draw every helping hand, on deck and on the bridge. There’s room for just one scene on the case. Which would you keep?',
    task:'Choose a scene to remember. Tap the crew on the boat or the crowd along the arch.',
    target:[40,26,95,71], other:[12,9,63,25],
    hint:'The boat cuts diagonally across the right. The crowd forms a curve high on the left.',
    found:'You mark the crew working together beneath the arch. Mei stepped ashore here and followed a caravan to the gate.',
    alternate:'You mark the crowd leaning over the rail. Mei stepped ashore here and followed a caravan to the gate.'
  },
  {
    seal:'門', landmark:'Camel train', title:'Through the gate', crop:[5650,650,1800],
    line:'A girl with charcoal on her fingers? She walked beside our camels, drawing them from the side. Look closely at the shape of each back.',
    task:'How many humps can you see on each camel in the pair on the left?',
    answers:['One','Two','Three'], correct:1, target:[11,31,44,64],
    hint:'Trace the back of the animal nearest the wall, starting behind its neck.',
    found:'Two peaks, just like the sketch. A tavern keeper saw the drawing and offered Mei her first job painting a sign.'
  },
  {
    seal:'店', landmark:'Tavern sign', title:'A first commission', crop:[3410,560,1500],
    line:'Mei painted a beautiful sign for my shop. Her father has never seen her lettering. Find the two characters on the upright board and take their shape back to him.',
    task:'Find the vertical sign that reads 正店, one character above the other.',
    target:[69,22,79,42], hint:'Look beside the broad parasol, just right of centre.',
    found:'Inside the case, you notice two faint practice strokes in Old Shen’s hand. He has been learning to write her name. The last sketch shows buckets beside a well.'
  },
  {
    seal:'井', landmark:'The well', title:'Where the map ends', crop:[1300,600,1300],
    line:'Mei comes here to wash her brushes. She drew the well from above, every opening in its place. Match that last mark and I’ll take you to her.',
    task:'How are the square openings of the well arranged?',
    answers:['In a single row','In a ring','Two by two'], correct:2, target:[49,33,70,49],
    hint:'Look between the wooden buckets near the top of the street.',
    found:'Four openings, two by two. The water carrier calls up to a window. A young woman comes down with ink on her fingers.'
  }
];

export const premise='Old Shen has carved a brush case for his daughter Mei. He knows she works in the city, but her only directions are seven little drawings. Carry his gift from the charcoal road to her door.';
export const ending=crowd=>'Mei opens the case. Inside, her father has carved a single word, “Painter.” She runs a thumb over the letters. “He used to hide the charcoal from me.” She paints '+(crowd?'a line of hands reaching down from the bridge':'the crew bending low beneath the arch')+' on the lid and asks you to take the finished map home to him.';
