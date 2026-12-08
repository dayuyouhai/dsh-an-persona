export function roughTokens(text) {
    let cjk = 0;
    let latin = 0;
    for (const char of text) {
        if (char.charCodeAt(0) <= 0x7f)
            latin += 1;
        else
            cjk += 1;
    }
    return cjk + Math.ceil(latin / 4);
}
