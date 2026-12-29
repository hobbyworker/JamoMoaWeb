// The module a page loads: it defines <jamomoa-converter>, once — a page may load it twice.

import { ConverterElement, defineConverter } from "./element";

defineConverter();

export { ConverterElement };
