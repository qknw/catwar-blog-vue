const escapeAttributeValue = (value) => String(value).replace(/"/g, '&quot;');

const formatPaddingValue = (rawValue) => {
    if (!rawValue) {
        return '0';
    }

    const parts = rawValue.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
        return '0';
    }

    return parts.map((part) => {
        if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(part)) {
            return Number(part) === 0 ? '0px' : `${part}px`;
        }
        return part;
    }).join(' ');
};

export const tagDefinitions = {
    b: { tag: 'b' }, i: { tag: 'i' }, u: { tag: 'u' }, s: { tag: 's' },
    o: { tag: 'span', style: 'text-decoration: overline' },
    center: { tag: 'div', align: 'center' },
    right: { tag: 'div', align: 'right' },
    justify: { tag: 'div', style: 'text-align: justify' },
    hr: { tag: 'hr', selfClosing: true },
    table: {
        tag: 'table',
        paramFunc: (p) => p === '=0' ? {} : (p ? { 'data-cell-color': p.substring(1) } : {})
    },
    tr: { tag: 'tr' },
    td: { tag: 'td' },
    header: {
        tag: 'a',
        class: 'headers',
        href: '#',
        paramFunc: (p, rawValue) => {
            const value = typeof rawValue === 'string' && rawValue.length ? rawValue : (p ? p.substring(1) : '');
            let id = value.trim();
            if ((id.startsWith('"') && id.endsWith('"')) || (id.startsWith("'") && id.endsWith("'"))) {
                id = id.slice(1, -1).trim();
            }
            return id ? { 'data-menu': id, 'data-id': id } : {};
        }
    },
    block: {
        tag: 'div',
        class: 'blocks',
        style: 'display: none',
        paramFunc: (p, rawValue) => {
            const value = typeof rawValue === 'string' && rawValue.length ? rawValue : (p ? p.substring(1) : '');
            let id = value.trim();
            if ((id.startsWith('"') && id.endsWith('"')) || (id.startsWith("'") && id.endsWith("'"))) {
                id = id.slice(1, -1).trim();
            }
            return id ? { 'data-menu': id, 'data-id': id } : {};
        }
    },
    color: { tag: 'span', style: 'color: {param}', param: true },
    font: { tag: 'span', style: 'font-family: {param}', param: true },
    size: { tag: 'span', style: 'font-size: {param}pt', param: true },
    bgr: { tag: 'span', style: 'background-color: {param}', param: true },
    bgrf: { tag: 'div', style: 'background-color: {param}', param: true },
    pad: { tag: 'div', style: 'padding: {param}', param: true, paramFormatter: formatPaddingValue },
    div: { tag: 'div', style: "background-image: url('{param}')", param: true },
    divr: { tag: 'div', style: "background-image: url('{param}')", param: true, afterOpen: '<br>' },
    img: {
        tag: 'img',
        selfClosing: true,
        noParamFunc: (content) => ({ src: content })
    },
    url: {
        tag: 'a',
        param: true,
        paramFunc: (p) => ({ href: p ? p.substring(1) : '#', target: '_blank' }),
        noParamFunc: (content) => ({ href: content, target: '_blank' })
    },
    br: { tag: 'br', selfClosing: true },
    ol: { tag: 'ol' },
    ul: { tag: 'ul' },
    li: { tag: 'li' },
    audio: {
        tag: 'audio',
        selfClosing: true,
        noParamFunc: (content) => {
            const src = content.trim();
            if (!src) {
                return '<audio controls=""></audio>';
            }
            return `<audio controls=""><source src="${src}" type="audio/mpeg"> Воспроизведение аудиофайлов не поддерживается вашим браузером.</audio>`;
        }
    },
    video: {
        tag: 'video',
        selfClosing: true,
        noParamFunc: (content) => ({ src: content.trim(), controls: '' })
    },
    code: { tag: 'pre' }
};

export const createBbcodeParser = (definitions) => (raw) => {
    if (typeof raw !== 'string' || raw.length === 0) {
        return '';
    }

    let str = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    str = str.replace(/\r\n?/g, '\n');

    const process = (text) => {
        const regex = /\[(\/)?([a-zA-Z0-9]+)(=[^\]]+)?\]|([^\[]+|\[)/g;
        let match;
        let result = '';
        const stack = [];

        const appendContent = (value) => {
            if (!value) {
                return '';
            }
            return value.replace(/\n/g, '<br>');
        };

        while ((match = regex.exec(text)) !== null) {
            const [fullMatch, isClosing, tagName, param, content] = match;

            if (content) {
                result += appendContent(content);
                continue;
            }

            const cleanTagName = tagName.trim().toLowerCase();
            const tagDef = definitions[cleanTagName];
            if (!tagDef) {
                result += fullMatch;
                continue;
            }

            if (isClosing) {
                if (stack.length > 0 && stack[stack.length - 1].toLowerCase() === cleanTagName) {
                    stack.pop();
                    if (cleanTagName === 'table') {
                        result += '</tbody></table>';
                    } else {
                        result += `</${tagDef.tag}>`;
                    }
                } else {
                    result += fullMatch;
                }
            } else {
                let attrs = '';
                if (tagDef.href) attrs += ` href="${escapeAttributeValue(tagDef.href)}"`;
                if (tagDef.class) attrs += ` class="${escapeAttributeValue(tagDef.class)}"`;

                let style = tagDef.style ? tagDef.style : '';

                if (param) {
                    const pValue = param.substring(1);
                    const trimmedParam = pValue.trim();
                    if (tagDef.param && style) {
                        const formattedValue = typeof tagDef.paramFormatter === 'function'
                            ? tagDef.paramFormatter(trimmedParam)
                            : trimmedParam;
                        style = style.replace('{param}', formattedValue);
                    }
                    if (tagDef.paramFunc) {
                        const pAttrs = tagDef.paramFunc(param, trimmedParam);
                        if (pAttrs && typeof pAttrs === 'object') {
                            for (const key in pAttrs) {
                                attrs += ` ${key}="${escapeAttributeValue(pAttrs[key])}"`;
                            }
                        }
                    }
                }

                if (tagDef.align) attrs += ` align="${escapeAttributeValue(tagDef.align)}"`;
                if (style) attrs += ` style="${escapeAttributeValue(style)}"`;

                if (tagDef.selfClosing) {
                    let innerContentMatch = text.substring(regex.lastIndex).match(/[^\[]*/);
                    let innerContent = '';
                    if (innerContentMatch) {
                        innerContent = innerContentMatch[0];
                        regex.lastIndex += innerContent.length;
                    }

                    const nextClosingTagMatch = text.substring(regex.lastIndex).match(/\[\/([^\]]+)\]/);

                    if (nextClosingTagMatch && nextClosingTagMatch[1].trim().toLowerCase() === cleanTagName) {
                        let rendered = null;
                        if (tagDef.noParamFunc) {
                            const response = tagDef.noParamFunc(innerContent.trim(), param);
                            if (typeof response === 'string') {
                                rendered = response;
                            } else if (response && typeof response === 'object') {
                                for (const key in response) {
                                    attrs += ` ${key}="${escapeAttributeValue(response[key])}"`;
                                }
                            }
                        }
                        if (rendered !== null) {
                            result += rendered;
                        } else {
                            result += `<${tagDef.tag}${attrs}>`;
                        }
                        regex.lastIndex += nextClosingTagMatch[0].length;
                    } else {
                        result += `<${tagDef.tag}${attrs}>`;
                    }

                } else {
                    result += `<${tagDef.tag}${attrs}>`;
                    if (tagDef.afterOpen) {
                        result += tagDef.afterOpen;
                    }
                    if (cleanTagName === 'table') {
                        result += '<tbody>';
                    }
                    stack.push(cleanTagName);
                }
            }
        }

        while (stack.length > 0) {
            const openTag = stack.pop();
            if (openTag.toLowerCase() === 'table') {
                result += '</tbody></table>';
            } else {
                const def = definitions[openTag.toLowerCase()];
                if (def) {
                    result += `</${def.tag}>`;
                }
            }
        }

        result = result
            .replace(/(<br>){2,}(?=<table\b)/gi, '<br><br>')
            .replace(/(<br>)+(?=<\/?(?:thead|tbody|tfoot|tr|td)\b)/gi, '\n')
            .replace(/(<br>)+(?=<\/table>)/gi, '\n');

        result = result.replace(/>([^<]*)</g, (match, text) => {
            let processed = text;
            if (processed.indexOf('ι') !== -1) {
                processed = processed.replace(/ι/g, '');
            }
            if (processed.indexOf('  ') !== -1) {
                processed = processed.replace(/ {2}/g, ' &nbsp;');
            }
            if (processed.indexOf(' —') !== -1) {
                processed = processed.replace(/ (?=—)/g, '&nbsp;');
            }
            if (processed === text) {
                return match;
            }
            return `>${processed}<`;
        });

        return result;
    };

    return process(str);
};

export const bbcodeToHtml = createBbcodeParser(tagDefinitions);

export const simpleTagMap = {
    b: { start: '[b]', end: '[/b]' },
    i: { start: '[i]', end: '[/i]' },
    u: { start: '[u]', end: '[/u]' },
    s: { start: '[s]', end: '[/s]' },
    o: { start: '[o]', end: '[/o]' },
    center: { start: '[center]', end: '[/center]' },
    right: { start: '[right]', end: '[/right]' },
    justify: { start: '[justify]', end: '[/justify]' },
    hr: { start: '[hr]', end: '' },
    br: { start: '[br]', end: '' },
    table: { start: '[table]\n', end: '\n[/table]' },
    tr: { start: '\t[tr]\n', end: '\n\t[/tr]' },
    td: { start: '\t\t[td]', end: '[/td]\n' },
    ol: { start: '[ol]\n', end: '\n[/ol]' },
    ul: { start: '[ul]\n', end: '\n[/ul]' },
    li: { start: '\t[li]', end: '[/li]\n' },
    audio: { start: '[audio]', end: '[/audio]' },
    video: { start: '[video]', end: '[/video]' },
    code: { start: '[code]', end: '[/code]' },
    img: { start: '[img]', end: '[/img]' }
};

export const promptTagMap = {
    url: { prompt: 'Введите URL', defaultValue: 'https://' },
    color: { prompt: 'Введите цвет (например, red или #FF0000)', defaultValue: 'red' },
    bgr: { prompt: 'Введите цвет фона', defaultValue: '#FFFF00' },
    bgrf: { prompt: 'Введите цвет фона для блока', defaultValue: '#FFFF00' },
    size: { prompt: 'Введите размер шрифта (число)', defaultValue: '12' },
    font: { prompt: 'Введите название шрифта', defaultValue: 'Arial' },
    header: { prompt: 'Введите ID заголовка', defaultValue: '1' },
    block: { prompt: 'Введите ID блока', defaultValue: '1' },
    div: { prompt: 'Введите URL изображения для фона', defaultValue: 'https://' },
    divr: { prompt: 'Введите URL изображения для фона (повторяющегося)', defaultValue: 'https://' },
    pad: { prompt: 'Введите отступ в пикселях (число или выражение)', defaultValue: '10' }
};

export const toolbarButtons = [
    { label: 'B', command: 'b', className: 'bold' },
    { label: 'I', command: 'i', className: 'italic' },
    { label: 'U', command: 'u', className: 'underline' },
    { label: 'S', command: 's', className: 'strike' },
    { label: 'Ō', command: 'o' },
    { label: 'center', command: 'center' },
    { label: 'right', command: 'right' },
    { label: 'justify', command: 'justify' },
    { label: 'url', command: 'url' },
    { label: 'img', command: 'img' },
    { label: 'color', command: 'color' },
    { label: 'bgr', command: 'bgr' },
    { label: 'bgrf', command: 'bgrf' },
    { label: 'size', command: 'size' },
    { label: 'font', command: 'font' },
    { label: 'hr', command: 'hr' },
    { label: 'br', command: 'br' },
    { label: 'header', command: 'header' },
    { label: 'block', command: 'block' },
    { label: 'table', command: 'table' },
    { label: 'tr', command: 'tr' },
    { label: 'td', command: 'td' },
    { label: 'ol', command: 'ol' },
    { label: 'ul', command: 'ul' },
    { label: 'li', command: 'li' },
    { label: 'audio', command: 'audio' },
    { label: 'video', command: 'video' },
    { label: 'div', command: 'div' },
    { label: 'divr', command: 'divr' },
    { label: 'code', command: 'code' },
    { label: 'pad', command: 'pad' }
];
