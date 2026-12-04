import { GuessData } from "./GuessData.js";
import { WordList } from "./WordList.js";

const date = new Date();
const seed = `9${date.getFullYear()}${(date.getMonth()+1).toString().padStart(2,"0")}${date.getDate().toString().padStart(2,"0")}`
const wordlist = WordList.fromURL("./wordlists/wordleblitz.txt");

export async function createTitle(elem) {
    const word = (await wordlist).randomize(1,seed)[0];
    console.log(`word of the day: ${word}`);
    const guessData = new GuessData(word,"BLITZ");
    elem.appendChild(guessData.buildElement())
    elem.createChildNode("div",{class:"dle"},"DLE");
}
