// A actor, B supporting player, K defender or keeper. No untrusted HTML.
const lines = {
  kick: "Off we go. A neutral ground and two newly drafted teams.|The whistle sounds. Time to see how these XIs fit together.|The draft is over. Now for the football.|Both teams start level. The opening half is underway.|Kickoff. Eleven picks apiece, ninety minutes ahead.|The first half begins. Which midfield will take control??",
  restart:
    "Back underway for the second half.|The second half starts with everything still to play for.|The restart brings us into the second forty-five.|Both sides are back out. Play resumes.|Away we go again after the interval.|The referee gets the second half going.",
  half: "Half-time. A chance to take stock.|That whistle takes us to the break.|The opening forty-five and added time are complete.|Time for the interval. Both sides can regroup.|The first half ends here.|The referee calls time on the opening period.",
  extra:
    "Level after ninety. Extra time begins.|Thirty more minutes to find a winner.|We need extra time to separate them.|The first period of extra time gets going.|No decision in regulation. We go again.|The tie goes into extra time.",
  extraRestart:
    "The last fifteen begin.|Back for the second half of extra time.|The final period of play opens.|One more quarter-hour before a possible shootout.|Extra time resumes after a short break.|The teams change ends for the last time.",
  interval:
    "Halfway through extra time.|A quick break before the final fifteen.|The first extra period is over.|Another interval, with fifteen to come.|The whistle ends the first extra period.|Time to change ends again.",
  whistle:
    "The period ends.|That is the end of this spell of play.|Time is up for this period.|The referee stops the clock.|The whistle goes after added time.|No more play in this period.",
  added:
    "Added time is announced.|The board is up for stoppage time.|We reach the end of scheduled time.|The additional minutes are confirmed.|The referee indicates the time to add.|The board shows the allowance for stoppages.",
  full: "Full-time. The result is confirmed.|That settles it. The match is over.|All done here. The score stands.|The contest is complete.|That is the final result.|The match ends here.",
  push: "More risk now as the side pushes on.|The press moves higher up the pitch.|An attacking approach, with less cover behind.|The team commits to a more aggressive press.|The plan is to force the issue.|A bolder approach to winning the ball back.",
  protect:
    "A more cautious shape now.|A cautious press from this side.|The emphasis switches to protecting space.|Less risk, more cover behind the ball.|The team keeps its pressure in check.|A measured approach without the ball.",
  direct:
    "The plan favours a quick break.|The side looks to attack in transition.|A direct route forward is the preference.|Quick carries are the attacking option here.|The side wants to break at speed.|The emphasis is on getting forward quickly.",
  build:
    "A patient approach through midfield.|The plan is to use the ball through the middle.|The team looks to control possession.|The midfield is central to this approach.|A measured build-up is the idea.|The side looks to play through midfield.",
  possession:
    "A takes up possession.|The ball is with A.|A looks for a way forward.|A considers the options.|Play runs through A.|A looks at the next move.",
  counter:
    "A launches a counter.|A looks to make the turnover count.|A gets the break moving.|A takes it forward in transition.|A leads the charge after the recovery.|A looks to catch the defence resetting.",
  tackle:
    "A wins the tackle.|A steps in to take possession.|A comes out of the challenge with the ball.|A stops the move with a tackle.|A takes the ball away cleanly.|A puts a foot in and wins it.",
  intercept:
    "A reads the pass.|A cuts out the ball.|The route is closed by A.|A spots the danger and intercepts.|A picks off the pass.|A gets across to break up the move.",
  clear:
    "A clears the danger.|A gets the ball away.|A brings the attack to an end.|A deals with the threat.|A clears before a shot can come.|A makes the clearance.",
  claim:
    "A claims it in goal.|Safe hands from A.|A gathers before a shot can develop.|A takes charge in the box.|The ball ends up safely with A.|A collects to end the attack.",
  offside:
    "A is caught offside.|The flag goes up against A.|A strays beyond the line.|Offside ends the move for A.|A is ahead of play. Flag up.|The line holds against A.",
  corner:
    "A wins a corner.|A earns a restart from the corner flag.|Corner awarded to the attacking side.|The ball goes behind for a corner.|An opportunity from the corner flag.|The referee points to the corner.",
  foul: "A fouls B.|A is penalised for the challenge on B.|B draws a foul from A.|The whistle goes against A.|A brings B down illegally.|The referee pulls up A for a foul.",
  free: "A wins a free kick.|A has earned the team a free kick.|A gets the decision and a dead ball.|Play can resume with a free kick.|The restart will be a free kick.|The free kick offers a chance to regroup.",
  yellow:
    "A goes into the book.|Yellow for A.|A receives a caution.|The referee shows A a yellow card.|A will have to be careful now. Booked.|A is cautioned for the foul.",
  second:
    "A sees a second yellow and goes off.|Two cautions for A. Dismissed.|A is sent off for a second booking.|Yellow again for A, followed by red.|A has to go. That is a second caution.|A leaves the pitch after a second yellow.",
  red: "A sees a straight red.|A is dismissed outright.|Red card for A. No second chance.|A is sent off directly for the challenge.|The referee goes straight to red for A.|A has to walk. Direct dismissal.",
  injury:
    "A needs attention before continuing.|Brief injury stoppage for A.|Play pauses while A recovers.|A takes a moment to recover.|A is checked and can carry on.|A needs a short break for treatment.",
  penalty:
    "A fouls B in the area. Penalty!|The referee points to the spot after the foul by A.|B wins a penalty from A.|A gives away a spot kick.|Penalty awarded against A for the challenge on B.|A catches B inside the box. Chance from the spot.",
  key: "A sets up B.|B gets the ball from A in shooting range.|A finds B for a shot.|A creates an opening for B.|A supplies the final pass to B.|B can shoot from the pass by A.",
  through:
    "A sends B through.|A finds a gap for B on the break.|B gets in behind from the pass by A.|A slips the ball through to B.|A threads a pass into the path of B.|B is through after a ball from A.",
  cross:
    "A crosses for B.|A lifts the ball in towards B.|B attacks the delivery from A.|A finds B with a cross.|A sends it over for B to head.|B meets the cross from A.",
  delivery:
    "A sends a cross into the area.|A delivers from wide.|A swings the ball in.|A puts the ball across goal.|A crosses into danger.|A sends it into the box.",
  own: "Own goal! A turns it in at the wrong end.|A diverts the ball past the wrong keeper. Own goal.|The cross goes in off A. Own goal!|A puts it into the wrong net.|A concedes an own goal from the delivery.|An own goal by A changes the score.",
  opener:
    "GOAL! A opens the scoring.|A makes the breakthrough!|First blood to the side of A. Goal!|A breaks the deadlock.|A gets the first goal of the game.|A puts the first goal on the board.",
  equal:
    "GOAL! A brings them level.|A squares the match!|The lead is gone. A equalises.|A restores parity with that finish.|All square again thanks to A.|A scores and the teams are level.",
  lead: "GOAL! A puts them in front.|A gives the team a one-goal lead.|The scores are level no longer. A strikes!|A scores to take the lead.|A edges the team ahead.|A finds the net and changes the lead.",
  goal: "GOAL! A scores.|A beats K and finds the net.|A adds to the tally.|The ball is in. A gets the goal.|A finishes the chance!|A gets on the scoresheet here.",
  miss: "A misses the target.|No test for K as A misses.|A cannot find the frame of the goal.|The effort from A goes astray.|A fails to hit the target.|A sends the attempt off target.",
  block:
    "K blocks the effort from A.|A shoots into the block by K.|K gets in the way of the shot.|The attempt from A is blocked by K.|K closes the route to goal.|A is denied by a block from K.",
  save: "K saves from A.|A hits the target but K keeps it out.|K denies A with a save.|A tests K without success.|K stops the effort from A.|A finds the keeper ready. K saves.",
  shootout:
    "Still level. Penalties will decide it.|We go to a shootout.|Spot kicks are needed after extra time.|The tie comes down to penalties.|No winner in extra time. Shootout next.|The keepers take centre stage for penalties.",
  converted:
    "A converts from the spot.|A beats B in the shootout.|A puts the kick away.|A scores a shootout penalty.|A makes the kick count.|A finds the net from twelve yards.",
  failed:
    "A fails to convert.|No goal from the kick by A.|A comes away empty from the spot.|The shootout attempt by A fails.|A cannot beat B from twelve yards.|A misses out in the shootout.",
};
for (const k in lines) lines[k] = lines[k].split("|");
function narrate(m, players) {
  const recent = new Map(),
    rng = require("./engine").random(m.seed ^ 8917);
  return m.events.map((e) => {
    const key = e.context || e.type,
      a = lines[key],
      last = recent.get(key) || [];
    const options = a.map((_, i) => i).filter((i) => !last.includes(i));
    const n = options[Math.floor(rng() ** 1.16 * options.length)];
    recent.set(key, [n, ...last.slice(0, 3)]);
    const ids = { A: e.actor, B: e.other, K: e.responder };
    let text = a[n].replace(/\b[ABK]\b/g, (c) =>
      ids[c] === undefined ? c : players[ids[c]].name,
    );
    if (e.plus != null) text += " +" + e.plus + " min";
    if (e.xg)
      text =
        (e.penalty
          ? "Spot kick"
          : e.body === "head"
            ? "Header"
            : e.distance >= 21
              ? "Long range"
              : e.xg >= 0.3
                ? "Big chance"
                : "Shot") +
        " · " +
        text;
    if (e.type === "goal" && e.other)
      text += " Assist: " + players[e.other].name + ".";
    if (e.type === "goal" && e.minute >= 85) text = "Late drama! " + text;
    return { key, n, text };
  });
}
module.exports = { lines, narrate };
