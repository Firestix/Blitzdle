import { GameWordLists } from "./GameWordLists.js";
import { WordGame } from "./WordGame.js";
import { ReplayMap } from "./Replay.js";
import { Toaster } from "./Toaster.js";
import { appSettings } from "./AppSettings.js";
import { BitArray } from "./BitArray.js";

const wordLists = new GameWordLists();

export class MultiWordGame extends EventTarget {
    /** @type {Element} */
    container;
    /** @type {HTMLDivElement} */
    guessContainer;
    /** @type {HTMLDivElement} */
    unusedLettersContainer;
    /** @type {HTMLDivElement} */
    gamesContainer;
    /** @type {WordGame[]} */
    games = [];
    /** @type {string[]} */
    guesses = [];
    currentGuess = "";
    /** @type {number} */
    startTime;
    /** @type {boolean} */
    gameStarted;
    /** @type {boolean} */
    gameFinished;
    /** @type {ReplayMap} */
    replay;
    /** @type {boolean} */
    isReplay;
    /** @type {FileReader} */
    replayReader;
    /** @type {HTMLDivElement} */
    timerElement;
    /** @type {HTMLDivElement} */
    guessesElement;
    /** @type {HTMLDivElement} */
    accuracyElement;
    /** @type {Date} */
    expire;
    /** @type {Toaster} */
    toaster;
    /**
     * 
     * @param {Element} elem 
     * @param {MultiWordGameSettings} settings 
     */
    constructor(elem, settings) {
        super();
        let gameSettings = {
            dailyMode: false,
            hardMode: false,
            easyMode: false,
            customMode: false,
            replayMode: false,
            startOnCreation: false,
            wordLength:5,
            ...settings
        };
        let numWords = gameSettings.numWords;
        let isDaily = gameSettings.dailyMode;
        let isHard = gameSettings.hardMode;
        let isEasy = gameSettings.easyMode;
        this.isReplay = gameSettings.replayMode;
        let isCustom = gameSettings.customMode;
        let seed = gameSettings.seed;
        let wordLength = gameSettings.wordLength;
        let rMapObj = {
            numWords,
            isDaily,
            isHard,
            isEasy,
            isCustom,
            wordLength
        }
        if (isCustom) {
            rMapObj.wordRng = gameSettings.wordRng
        } else {
            rMapObj.seed = seed;
        }
        this.replay = ReplayMap.fromObject(rMapObj);
        
        this.replayReader = new FileReader();
        this.replayReader.onloadend = (e) => this.replayReaderHandler(e, "gameState");
        this.container = elem;
        this.expire = new Date();
        console.log("Time of creation:",this.expire.toLocaleString("en-US"))
        this.expire.setUTCHours(this.expire.getUTCHours() - 2, 0, 0, 0);
        if (this.isDaily) console.log("Daily Game:",`${this.expire.getUTCFullYear()}-${this.expire.getMonth()+1}-${this.expire.getUTCDate()}`)
        this.expire.setUTCHours(2, 0, 0, 0);
        this.expire.setUTCHours(this.expire.getUTCHours() + 24);
        console.log("Expire Time:",this.expire.toLocaleString("en-US"),this.expire.toUTCString())
        if (gameSettings.startOnCreation) {
            this.start();
        }
    }
    get gameSeed() {
        return this.replay.seed;
    }
    get isDaily() {
        return this.replay.isDaily;
    }
    get isHard() {
        return this.replay.isHard;
    }
    get isEasy() {
        return this.replay.isEasy;
    }
    get isCustom() {
        return this.replay.isCustom;
    }
    get numWords() {
        return this.replay.numWords;
    }
    get wordLength() {
        return this.replay.wordLength;
    }
    get accuracy() {
        let enterKeys = this.replay.actions.filter(v=>v[1].type == "key" && v[1].value == 13).length+1;
        return this.guesses.length > 0 ? this.guesses.length / enterKeys * 100 : 100;
    }
    async start() {
        await wordLists.loadWordLists(this.wordLength)
        this.initContainer();
        let wl = this.wordLength;
        let completeWordList = wordLists.completeWordList[wl];
        let selectWordList = wordLists.selectWordList[wl];
        if (completeWordList === undefined || selectWordList === undefined) throw `Word List of length ${wl} does not exist`
        let listToUse = [];
        if (this.isCustom) {
            listToUse = this.isHard ? completeWordList.wordsAtIndexes(...this.replay.wordRng) : selectWordList.wordsAtIndexes(...this.replay.wordRng);
        } else {
            listToUse = this.isHard ? completeWordList.randomize(this.numWords, this.gameSeed) : selectWordList.randomize(this.numWords, this.gameSeed);
        }
        for (let x = 0, xlen = listToUse.length; x < xlen; x++) {
            let div = this.gamesContainer.createChildNode("div", { class: "gameContainer" });
            this.games.push(new WordGame(div, x, listToUse[x], this.guesses, this.toaster));
        }
        this.buildUnusedLettersElements();
        if (!this.isReplay) {
            document.addEventListener("keydown", (e) => {
                this.keyHandler(e);
            });
            this.guessContainer.addEventListener("animationend", (e) => {
                this.guessContainer.classList.remove("inpErr");
            });
        }
    }
    async guess() {
        console.log(`guessing with currentGuess: ${this.currentGuess}`);
        let guessedAlready = this.guesses.includes(this.currentGuess);
        let wl = wordLists.completeWordList[this.wordLength];
        let inWordList = (wl).includes(this.currentGuess)
        if (this.currentGuess.length == this.wordLength && !guessedAlready && inWordList) {
            if (!this.gameStarted) {
                this.gameStarted = true;
                this.startTime = Date.now();
                this.replay.timestamp = Date.now();
                this.replay.firstGuess = this.currentGuess.split("").map(c => c.charCodeAt(0));
            }
            this.guesses.unshift(this.currentGuess);
            for (let g of this.games) {
                if (g.solved) continue;
                g.guess(this.currentGuess);
            }
            if (this.games.filter(g => g.solved).length == this.games.length) {
                this.gameFinished = true;
                localStorage.removeItem("gameState");
                if (!this.isReplay) {
                    if (this.isDaily || this.isCustom) {
                        let dailyReader = new FileReader();
                        dailyReader.readAsDataURL(new Blob([this.replay.encode()], { type: "application/octet-stream" }));
                        dailyReader.onloadend = async (e) => this.replayReaderHandler(e, this.isCustom ? await MultiWordGame.encodeCustomGameString(this.hardMode, this.numWords, this.wordLength, this.replay.wordRng) : this.isHard ? "expert" : this.isEasy ? "easy" : "normal");
                    }
                }
                this.dispatchEvent(new CustomEvent("finished", {detail:{gameState:this}}))
            }
            this.currentGuess = "";
            this.buildGuessContainerElements();
        } else {
            this.guessContainer.classList.add("inpErr");
            if (this.accuracyElement) {
                this.accuracyElement.innerHTML = `${this.accuracy.toFixed(1)}%`;
            }
        }
        if (!this.gameFinished && !this.isReplay) this.replayReader.readAsDataURL(new Blob([this.replay.encode()], { type: "application/octet-stream" }));
        this.buildUnusedLettersElements();
    }
    /**
     * 
     * @param {KeyboardEvent} e 
     */
    keyHandler(e) {
        this.guessContainer.classList.remove("inpErr");
        if (!this.gameFinished) {
            if (this.gameStarted) {
                this.replay.insert(e)
                if (!this.isReplay && e.keyCode != 13) this.replayReader.readAsDataURL(new Blob([this.replay.encode()], { type: "application/octet-stream" }));
            }
            this.modifyGuess(e.keyCode);
        }
    }
    /**
     * 
     * @param {ProgressEvent<FileReader>} e 
     * @param {string} key 
     */
    replayReaderHandler(e, key) {
        let gameStateObj = {
            state: e.target.result.replace(/data:\S+\/\S+;base64,/,"").replaceAll("=","").replaceAll("+","-").replaceAll("/","_")
        };
        if (this.isDaily) gameStateObj.expire = this.expire.getTime();
        localStorage.setItem(key, JSON.stringify(gameStateObj));
    }
    /**
     * 
     * @param {number} code 
     */
    modifyGuess(code) {
        switch (code) {
            // Enter Key
            case 13:
                this.guess();
                break;
            // Backspace Key
            case 8:
            // Delete Key
            case 46:
                if (this.currentGuess.length > 0) this.currentGuess = this.currentGuess.substring(0, this.currentGuess.length - 1);
                this.buildGuessContainerElements();
                break;
            default:
                // Keys A-Z
                if (code > 64 && code < 91) {
                    if (this.currentGuess.length < this.wordLength) {
                        this.currentGuess += String.fromCharCode(code);
                    }
                }
                this.buildGuessContainerElements();
        }
    }
    buildGuessContainerElements() {
        this.guessContainer.innerHTML = "";
        for (let x = 0; x < this.wordLength; x++) {
            this.guessContainer.createChildNode("div", { class: "guessLetter" + (this.currentGuess.length == x + 1 ? " letterInp" : "") }, (div) => {
                div.createChildNode("div", { style: this.currentGuess[x] ? "" : "color:transparent;" }, this.currentGuess[x] ? this.currentGuess[x] : "_");
            });
        }
    }
    buildUnusedLettersElements() {
        this.buildTimerElement();
        this.buildAccuracyElement();
        this.buildGuessesElement();
        this.unusedLettersContainer.innerHTML = "";
        let usedLetters = [];
        for (let guess of this.guesses) {
            for (let c = 0; c < guess.length; c++) {
                if (!usedLetters.includes(guess[c])) usedLetters.push(guess[c]);
            }
        }
        this.unusedLettersContainer.createChildNode("div", { class: "keyboardConatiner" }, (div) => {
            let rows = [
                [{ Q: 81 }, { W: 87 }, { E: 69 }, { R: 82 }, { T: 84 }, { Y: 89 }, { U: 85 }, { I: 73 }, { O: 79 }, { P: 80 }],
                [{ A: 65 }, { S: 83 }, { D: 68 }, { F: 70 }, { G: 71 }, { H: 72 }, { J: 74 }, { K: 75 }, { L: 76 }],
                [{ "↩": 13 }, { Z: 90 }, { X: 88 }, { C: 67 }, { V: 86 }, { B: 66 }, { N: 78 }, { M: 77 }, { "⌫": 46 }]
            ];
            div.createChildNode("div", { class: "keyboardHeader" }, (div) => {
                div.createChildNode("div", `${appSettings.settings.showAccuracy && appSettings.settings.showGuesses && appSettings.settings.timer !== "none" ? "" : "Blitzdle "}${this.isHard ? "🔶" : this.isEasy ? "🟢" : "🟦"}${this.isDaily ? "📆" : this.isCustom ? "🔧" : "🎲"}`);
                if (appSettings.settings.showAccuracy) {
                    div.createChildNode("div", (div) => {
                        div.appendChild(this.accuracyElement);
                    });
                }
                if (appSettings.settings.showGuesses) {
                    div.createChildNode("div", (div) => {
                        div.appendChild(this.guessesElement);
                    });
                }
                if (appSettings.settings.timer !== "none") {
                    div.createChildNode("div", (div) => {
                        div.appendChild(this.timerElement);
                    });
                }
            });
            let hintData = {};
            for (let game of this.games) {
                if (game.solved) continue;
                let { correctLetters, couldHaveLetters } = game.getLetterHintData();
                for (let letter of correctLetters) {
                    hintData[letter] = 2;
                }
                for (let letter of couldHaveLetters) {
                    hintData[letter] = hintData[letter] || 1;
                }
            }
            for (let row of rows) {
                div.createChildNode("div", { class: "keyboardRow" }, (div) => {
                    for (let data of row) {
                        let char = Object.keys(data)[0];
                        let code = data[char];
                        let addEvent = (div) => {
                            if (code < 65) {
                                div.classList.add("wideKey");
                            }
                            div.addEventListener("click", () => {
                                if (!this.isReplay) this.keyHandler({ type: "keydown", keyCode: code });
                            });
                        };
                        let keyButton = div.createChildNode("div", { class: "keyButton" }, (div) => {
                            div.createChildNode("div", char);
                            addEvent(div);
                        });
                        if (!usedLetters.includes(char)) {
                            keyButton.classList.add("unused");
                        } else {
                            keyButton.classList.add("used");
                            if (hintData[char]) {
                                keyButton.classList.add(hintData[char] == 2 ? "keyCorrect" : "keyHasLetter");
                            }
                        }
                    }
                });
            }
        });
    }
    buildTimerElement() {
        if (appSettings.settings.timer !== "none") this.timerElement = document.quickElement("div", { class: "timer" }, MultiWordGame.formatTime(0));
    }
    startTimer() {
        if (appSettings.settings.timer !== "none") {
            window.requestAnimationFrame(() => { this.updateTimer(); });
        }
    }
    updateTimer() {
        if (appSettings.settings.timer !== "none") {
            let useMills = appSettings.settings.timer == "normal";
            if (this.timerElement) {
                if (this.gameStarted) {
                    this.timerElement.innerHTML = MultiWordGame.formatTime(Date.now() - this.startTime, useMills);
                } else {
                    this.timerElement.innerHTML = MultiWordGame.formatTime(0,useMills);
                }
            }
            if (this.gameFinished) {
                this.timerElement.innerHTML = MultiWordGame.formatTime(this.replay.timeOfLastKeyPress(),useMills);
            } else {
                window.requestAnimationFrame(() => { this.updateTimer(); });
            }
        }
    }
    buildGuessesElement() {
        if (appSettings.settings.showGuesses) this.guessesElement = document.quickElement("div", { class: "guesses" }, this.guesses.length.toString());
    }
    buildAccuracyElement() {
        if (appSettings.settings.showAccuracy) this.accuracyElement = document.quickElement("div", { class: "accuracy" }, `${this.accuracy.toFixed(1)}%`);
    }
    initContainer() {
        this.container.innerHTML = "";
        this.container.dataset.wordlength = this.wordLength;
        this.guessContainer = this.container.createChildNode("div", { class: "guessContainer" });
        this.unusedLettersContainer = this.container.createChildNode("div", { class: "unusedLettersContainer" });
        this.toaster = new Toaster(this.container);
        // this.buildUnusedLettersElements();
        this.gamesContainer = this.container.createChildNode("div", { class: "gamesContainer" });
        this.buildGuessContainerElements();
        this.startTimer();
    }
    /**
     * 
     * @param {Element} elem 
     * @param {ReplayMap} replayMap 
     * @param {boolean} dataOnly 
     * @returns 
     */
    static async fromReplayMap(elem, replayMap, dataOnly) {
        let game = new MultiWordGame(elem, replayMap.settings);
        game.replay = replayMap;
        game.startTime = replayMap.timestamp;
        let { guesses, currentGuess } = await MultiWordGame.generateGuesses(replayMap.firstGuess, replayMap.actions);
        game.guesses = guesses;
        game.currentGuess = currentGuess;
        game.gameStarted = true;
        if (!dataOnly) game.start();
        return game;
    }
    /**
     * 
     * @param {number[]} firstGuess 
     * @param {[number,{type:"key",value:number}][]} data 
     * @returns 
     */
    static async generateGuesses(firstGuess, data) {
        await wordLists.loadWordLists(firstGuess.length)
        let currentGuess = "";
        let lettersTyped = [...firstGuess, 13, ...data.filter(e=>e[1].type == "key").map(v=>v[1].value)];
        let guesses = [];
        let wl = firstGuess.length;
        for (let x = 0, xlen = lettersTyped.length; x < xlen; x++) {
            let code = lettersTyped[x];
            switch (code) {
                case 13:
                    if (currentGuess.length == wl && !guesses.includes(currentGuess) && wordLists.completeWordList[wl].includes(currentGuess)) {
                        guesses.unshift(currentGuess);
                        currentGuess = "";
                    }
                    break;
                case 8:
                case 46:
                    if (currentGuess.length > 0) currentGuess = currentGuess.substring(0, currentGuess.length - 1);
                    break;
                default:
                    if (code > 64 && code < 91) {
                        if (currentGuess.length < wl) {
                            currentGuess += String.fromCharCode(code);
                        }
                    }
            }
        }
        return { guesses, currentGuess };
    }
    /**
     * 
     * @param {Element} elem 
     * @param {ArrayBuffer} replay 
     * @param {boolean} dataOnly 
     * @returns 
     */
    static async fromReplay(elem, replay, dataOnly = false) {
        let replayData = new ReplayMap(replay);
        let gameSettings = {
            seed: replayData.seed,
            dailyMode: replayData.isDaily,
            hardMode: replayData.isHard,
            customMode: replayData.isCustom,
            numWords: replayData.numWords,
            easyMode: replayData.isEasy,
            replayMode: true,
            startOnCreation: !dataOnly
        };
        if (replayData.isCustom) {
            gameSettings.wordRng = replayData.wordRng
        } else {
            gameSettings.seed = replayData.seed;
        }
        let game = new MultiWordGame(elem, gameSettings);
        if (!dataOnly) {
            let firstGuess = replayData.firstGuess;
            for (let c = 0; c < firstGuess.length; c++) {
                window.setTimeout(() => {
                    game.keyHandler({ type:"keydown", keyCode: firstGuess[c] });
                }, 1000+150*(c+1)); 
            }
            let actions = replayData.actions;
            window.setTimeout(() => {
                game.keyHandler({ keyCode: 13 });
                for (let action of actions) {
                    window.setTimeout(() => {
                        game.keyHandler({ type:"keydown", keyCode: action[1].value });
                    }, action[0]);
                }
            }, 1000+150*(firstGuess.length+1));
        } else {
            game.replay = data;
            let { guesses } = await MultiWordGame.generateGuesses(settings, data);
            game.guesses = guesses;
            game.gameFinished = true;
        }
        return {game,replayData};
    }
    /**
     * 
     * @param {number} mills 
     * @param {boolean} useMills 
     * @returns 
     */
    static formatTime(mills, useMills = true) {
        let hours = Math.floor(mills / 1000 / 60 / 60);
        let minutes = Math.floor(mills / 1000 / 60) % 60;
        let seconds = Math.floor(mills / 1000) % 60;
        let millis = useMills ? "." + mills.toString().slice(-3).slice(0, 2).padStart(2,"0") : "";
        let str = `${mills >= (1000 * 60 * 60) ? hours.toString().padStart(2, "0") + ":" : ""}${mills >= (1000 * 60) ? minutes.toString().padStart(2, "0") + ":" : ""}${seconds.toString().padStart(2, "0")}${millis}`;
        return str;
    }
    /**
     * 
     * @param {boolean} hardMode 
     * @param {number} numWords 
     * @param {number} wordLength 
     * @param {number[]} wordIndexes 
     * @returns 
     */
    static async encodeCustomGameString(hardMode, numWords, wordLength, wordIndexes) {
        return new Promise((res,rej)=>{
            let settingBit = BitArray.from([false, hardMode, true, false]);
            let buffer = new ArrayBuffer(4 + (2 * numWords));
            let settingsView = new DataView(buffer, 0, 4);
            settingsView.setUint8(0, 3);
            settingsView.setUint8(1, settingBit);
            settingsView.setUint8(2, numWords);
            settingsView.setUint8(3, wordLength);
            let rngView = new Uint16Array(buffer, 4);
            for (let x = 0; x < rngView.length; x++) {
                rngView[x] = wordIndexes[x];
            }
            let reader = new FileReader();
            reader.readAsDataURL(new Blob(["blitzdle",buffer], { type: "application/octet-stream" }));
            reader.onloadend = (e)=>{
                res(e.target.result.replace(/data:\S+\/\S+;base64,/, "").replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_"));
            };
        })
    }
}

/**
 * @typedef {object} MultiWordGameSettings
 * @prop {boolean} dailyMode
 * @prop {boolean} hardMode
 * @prop {boolean} easyMode
 * @prop {boolean} customMode
 * @prop {boolean} replayMode
 * @prop {boolean} startOnCreation
 * @prop {number} seed
 * @prop {number} numWords
 * @prop {number} wordLength
 * @prop {number[]?} wordRng
 */
