import React from 'react';
const css = `
@keyframes iq-rise{from{opacity:0;transform:translateY(8px) scale(.94)}to{opacity:1;transform:none}}
.iq-snap{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.iq-snap::-webkit-scrollbar{display:none}
.iq-snap>*{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always}
`;
/** Keyframes for this feature. React hoists it into <head> once. */
export const Motion = () => <style href="iq-feed" precedence="default">{css}</style>;
