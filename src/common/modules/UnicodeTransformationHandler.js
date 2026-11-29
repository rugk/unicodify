import { fontLetters, formats, CASE_ID_PREFIX, CODE_CASE_ID_PREFIX, FONT_ID_PREFIX, FORMAT_ID_PREFIX, TRANSFORMATION_TYPE } from "/common/modules/data/Fonts.js";

const segmenter = new Intl.Segmenter();
const segmenterWord = new Intl.Segmenter([], { granularity: "word" });
const segmenterSentence = new Intl.Segmenter([], { granularity: "sentence" });

/**
 * Transforms the given text according to the given transformation.
 *
 * @public
 * @param {string} text
 * @param {string} transformationId
 * @returns {string}
 * @throws {Error}
 */
export function transformText(text, transformationId) {
    let output;
    const transformationType = getTransformationType(transformationId);
    switch (transformationType) {
        case TRANSFORMATION_TYPE.CASING:
            output = changeCase[transformationId.slice(CASE_ID_PREFIX.length)](text);
            break;
        case TRANSFORMATION_TYPE.CODE_CASING:
            output = changeCodeCase[transformationId.slice(CODE_CASE_ID_PREFIX.length)](text);
            break;
        case TRANSFORMATION_TYPE.FONT:
            output = changeFont(text, transformationId);
            break;
        case TRANSFORMATION_TYPE.FORMAT:
            output = changeFormat(text, transformationId);
            break;
        default:
            throw new Error(`Transformation with id=${transformationId} is unknown and could not be processed.`);
    }

    if (output == null) {
        console.error(`Error while transforming text with id=${transformationId}. Skipping…`);
    }
    return output;
}

/**
 * Return the type of the transformation.
 *
 * @public
 * @param {string} transformationId
 * @returns {symbol} TRANSFORMATION_TYPE
 * @throws {Error}
 */
export function getTransformationType(transformationId) {
    if (transformationId.startsWith(CASE_ID_PREFIX)) {
        return TRANSFORMATION_TYPE.CASING;
    }
    if (transformationId.startsWith(CODE_CASE_ID_PREFIX)) {
        return TRANSFORMATION_TYPE.CODE_CASING;
    }
    if (transformationId.startsWith(FONT_ID_PREFIX)) {
        return TRANSFORMATION_TYPE.FONT;
    }
    if (transformationId.startsWith(FORMAT_ID_PREFIX)) {
        return TRANSFORMATION_TYPE.FORMAT;
    }
    throw new Error(`Error while getting transformation type. Transformation with id=${transformationId} is unknown.`);

}

/**
 * Capitalize Each Word.
 *
 * @param {string} text
 * @returns {string}
 */
function capitalizeEachWord(text) {
    return Array.from(segmenterWord.segment(text), ({ segment, isWordLike }) => {
        if (isWordLike) {
            return segment.toLocaleLowerCase().replace(/\p{Cased}\p{M}*/u, (match) => match.toLocaleUpperCase());
        }
        return segment;
    }).join("");
}

/**
 * Sentence Case.
 *
 * @param {string} text
 * @returns {string}
 */
function sentenceCase(text) {
    return Array.from(segmenterSentence.segment(text), ({ segment }) => {
        return segment.toLocaleLowerCase().replace(/\p{Cased}\p{M}*/u, (match) => match.toLocaleUpperCase());
    }).join("");
}

/**
 * Changes the Unicode font of the given text.
 *
 * It replaces each ASCII character in the text with the corresponding character from the Unicode font.
 *
 * @param {string} text
 * @param {string} chosenFont
 * @returns {string}
 * @throws {Error}
 */
function changeFont(text, chosenFont) {
    const font = fontLetters[chosenFont.slice(FONT_ID_PREFIX.length)];
    if (!font) {
        throw new Error(`Font ${chosenFont} could not be processed.`);
    }
    let output = "";

    for (let letter of text.normalize("NFD")) {
        const code = letter.codePointAt(0);
        if (code >= 0x20 && code < 0x7F) {
            if (font.length === 95) {
                letter = font[code - " ".codePointAt(0)];
            } else if (letter >= "A" && letter <= "Z") {
                letter = font[code - "A".codePointAt(0)];
            } else if (letter >= "a" && letter <= "z") {
                if (font.length === 26 || font.length === 26 + 10) {
                    letter = font[code - "a".codePointAt(0)];
                } else if (font.length === 26 + 26 || font.length === 26 + 26 + 10) {
                    letter = font[code - "a".codePointAt(0) + 26];
                }
            } else if (letter >= "0" && letter <= "9") {
                if (font.length === 26 + 10) {
                    letter = font[code - "0".codePointAt(0) + 26];
                } else if (font.length === 26 + 26 + 10) {
                    letter = font[code - "0".codePointAt(0) + 26 + 26];
                }
            }
        }
        output += letter;
    }

    return output.normalize();
}

/**
 * Changes the Unicode format of the given text.
 *
 * @param {string} text
 * @param {string} chosenFormat
 * @returns {string}
 * @throws {Error}
 */
function changeFormat(text, chosenFormat) {
    const format = formats[chosenFormat.slice(FORMAT_ID_PREFIX.length)];
    if (!format) {
        throw new Error(`Format ${chosenFormat} could not be processed.`);
    }

    return Array.from(segmenter.segment(text), ({ segment }) => {
        // \p{Control}\p{Format}\p{Line_Separator}\p{Paragraph_Separator}
        if (/^[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u.test(segment)) {
            return segment;
        }
        return segment + format;
    }).join("");
}

/**
 * Toggle Case.
 *
 * @param {string} atext
 * @returns {string}
 */
function toggleCase(atext) {
    return Array.from(segmenter.segment(atext), ({ segment }) => {
        // \p{Changes_When_Uppercased}
        if (/\p{CWU}/u.test(segment)) {
            return segment.toLocaleUpperCase();
        }
        // \p{Changes_When_Lowercased}
        if (/\p{CWL}/u.test(segment)) {
            return segment.toLocaleLowerCase();
        }
        return segment;
    }).join("");
}

/**
 * Change Case
 *
 * @constant
 * @type {Object.<string, function(string): string>}
 */
const changeCase = Object.freeze({
    SentenceCase: sentenceCase,
    Lowercase: (str) => str.toLocaleLowerCase(),
    Uppercase: (str) => str.toLocaleUpperCase(),
    CapitalizeEachWord: capitalizeEachWord,
    ToggleCase: toggleCase
});

/**
 * Split string to change coding case.
 *
 * @param {string} str
 * @returns {string[]}
 */
function split(str) {
    // \p{Alphabetic} \p{Mark} \p{Decimal_Number} \p{Join_Control}
    const re = /[^\p{Alpha}\p{M}\p{Nd}\p{Join_C}]+/gu;
    let arr = str.split(/\s+/u).map((x) => x.replaceAll(re, "")).filter(Boolean);
    if (!arr.length || arr.length > 1) {
        return arr;
    }

    arr = str.split(re).filter(Boolean);
    // \p{Uppercase}
    return !arr.length || arr.length > 1 ? arr : arr[0].match(/\p{Upper}\P{Upper}*|\P{Upper}+/gu);
}

/**
 * Lower camel case.
 *
 * @param {string} atext
 * @returns {string}
 */
function camelCase(atext) {
    const [head = "", ...tail] = split(atext);
    return head.toLowerCase() + tail.map((x) => x.toLowerCase().replace(/\p{Cased}\p{M}*/u, (match) => match.toUpperCase())).join("");
}

/**
 * Upper camel case.
 *
 * @param {string} atext
 * @returns {string}
 */
function upperCamelCase(atext) {
    return split(atext).map((x) => x.toLowerCase().replace(/\p{Cased}\p{M}*/u, (match) => match.toUpperCase())).join("");
}

/**
 * Snake case.
 *
 * @param {string} atext
 * @returns {string}
 */
function snakeCase(atext) {
    return split(atext).map((x) => x.toLowerCase()).join("_");
}

/**
 * Constant case.
 *
 * @param {string} atext
 * @returns {string}
 */
function constantCase(atext) {
    return split(atext).map((x) => x.toUpperCase()).join("_");
}

/**
 * Ada case.
 *
 * @param {string} atext
 * @returns {string}
 */
function adaCase(atext) {
    return split(atext).map((x) => x.toLowerCase().replace(/\p{Cased}\p{M}*/u, (match) => match.toUpperCase())).join("_");
}

/**
 * Kebab case.
 *
 * @param {string} atext
 * @returns {string}
 */
function kebabCase(atext) {
    return split(atext).map((x) => x.toLowerCase()).join("-");
}

/**
 * Train case.
 *
 * @param {string} atext
 * @returns {string}
 */
function trainCase(atext) {
    return split(atext).map((x) => x.toUpperCase()).join("-");
}

/**
 * Change Coding Case
 *
 * @constant
 * @type {Object.<string, function(string): string>}
 */
const changeCodeCase = Object.freeze({
    CamelCase: camelCase,
    UpperCamelCase: upperCamelCase,
    SnakeCase: snakeCase,
    ConstantCase: constantCase,
    AdaCase: adaCase,
    KebabCase: kebabCase,
    TrainCase: trainCase
});
