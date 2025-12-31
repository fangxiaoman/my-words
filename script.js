let vocabulary = [];
let wordStats = JSON.parse(localStorage.getItem('wordStats')) || {};
let keywordMap = {}; 
let currentWord = null;
const synth = window.speechSynthesis;

// 初始化数据
fetch('3-CET4-顺序.json')
    .then(response => response.json())
    .then(data => {
        vocabulary = data;
        buildKeywordMap(); 
        vocabulary.forEach(item => { if (wordStats[item.word] === undefined) wordStats[item.word] = 0; });
        updateUI();
        showNextWord();
    });

// 构建深度联想网
function buildKeywordMap() {
    vocabulary.forEach(item => {
        item.translations.forEach(t => {
            const cleanText = t.translation.replace(/[，。；（）\s]/g, '');
            for (let i = 0; i < cleanText.length - 1; i++) {
                const key = cleanText.substring(i, i + 2);
                if (!keywordMap[key]) keywordMap[key] = new Set();
                keywordMap[key].add(item.word);
            }
        });
    });
}

// 权重抽词逻辑
function showNextWord() {
    let unvisited = vocabulary.filter(item => wordStats[item.word] === 0);
    let targetWord = unvisited.length > 0 
        ? unvisited[Math.floor(Math.random() * unvisited.length)]
        : [...vocabulary].sort((a, b) => wordStats[a.word] - wordStats[b.word]).slice(0, 15)[Math.floor(Math.random() * 15)];
    displayWord(targetWord.word);
}

// 核心显示函数
function displayWord(wordText) {
    const wordData = vocabulary.find(item => item.word === wordText);
    if (!wordData) return;
    currentWord = wordData;
    wordStats[wordText] = (wordStats[wordText] || 0) + 1;
    saveData();

    document.getElementById('current-word').innerText = wordData.word;
    document.getElementById('view-count-tag').innerText = `频次: ${Math.floor(wordStats[wordText])}`;
    document.getElementById('current-translation').innerText = wordData.translations.map(t => `[${t.type}] ${t.translation}`).join(', ');
    document.getElementById('current-phrases').innerHTML = wordData.phrases ? wordData.phrases.map(p => `<div><b>${p.phrase}</b>: ${p.translation}</div>`).join('') : "暂无短语";

    // 加载音标
    const phoneticDiv = document.getElementById('phonetic');
    phoneticDiv.innerText = "loading...";
    fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${wordText}`)
        .then(res => res.json())
        .then(data => {
            const p = data[0]?.phonetic || data[0]?.phonetics?.find(ph => ph.text)?.text || "";
            phoneticDiv.innerText = p || "[no phonetic]";
        })
        .catch(() => { phoneticDiv.innerText = ""; });

    renderDeepRelatedWords(wordData);
    updateUI();
}

// 渲染联想词（双向对称逻辑）
function renderDeepRelatedWords(wordData) {
    const container = document.getElementById('related-words-container');
    container.innerHTML = '';
    let relatedWords = new Set();
    wordData.translations.forEach(t => {
        const cleanText = t.translation.replace(/[，。；（）\s]/g, '');
        for (let i = 0; i < cleanText.length - 1; i++) {
            const key = cleanText.substring(i, i + 2);
            if (keywordMap[key]) keywordMap[key].forEach(w => { if (w !== wordData.word) relatedWords.add(w); });
        }
    });

    let sortedRelated = Array.from(relatedWords)
        .map(w => vocabulary.find(v => v.word === w))
        .sort((a, b) => wordStats[a.word] - wordStats[b.word])
        .slice(0, 5);

    if (sortedRelated.length === 0) {
        sortedRelated = vocabulary.filter(v => v.word.startsWith(wordData.word.substring(0, 2)) && v.word !== wordData.word).slice(0, 3);
    }

    sortedRelated.forEach(rel => {
        const div = document.createElement('div');
        div.className = 'related-item';
        div.innerHTML = `<div class="rel-w">${rel.word}</div><div class="rel-t">${rel.translations[0].translation}</div>`;
        div.onclick = () => displayWord(rel.word);
        container.appendChild(div);
    });
}

// 点击发音
function speakCurrentWord() {
    if (!currentWord) return;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(currentWord.word);
    utter.lang = 'en-US';
    utter.rate = 0.8;
    synth.speak(utter);
}

// 太简单逻辑（推后10%）
function markAsEasy() {
    if (!currentWord) return;
    wordStats[currentWord.word] += vocabulary.length * 0.1;
    saveData();
    showNextWord();
}

function updateUI() {
    const total = vocabulary.length;
    const seenCount = vocabulary.filter(item => wordStats[item.word] > 0).length;
    const percent = Math.floor((seenCount / total) * 100);
    document.getElementById('study-progress').value = percent;
    document.getElementById('progress-percent').innerText = `进度: ${percent}%`;
    document.getElementById('count-summary').innerText = `${seenCount} / ${total}`;
}

function saveData() {
    localStorage.setItem('wordStats', JSON.stringify(wordStats));
}