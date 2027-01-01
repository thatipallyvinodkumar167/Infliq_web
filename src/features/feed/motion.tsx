import React from 'react';
const css = `
@keyframes iq-burst{0%{transform:scale(.2) rotate(-14deg);opacity:0}18%{transform:scale(1.18) rotate(4deg);opacity:1}32%{transform:scale(.96) rotate(0)}70%{transform:scale(1);opacity:1}100%{transform:scale(1.25) translateY(-26px);opacity:0}}
@keyframes iq-pop{0%{transform:scale(1)}35%{transform:scale(1.32) rotate(-8deg)}100%{transform:scale(1)}}
@keyframes iq-rise{from{opacity:0;transform:translateY(8px) scale(.94)}to{opacity:1;transform:none}}
.iq-snap{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.iq-snap::-webkit-scrollbar{display:none}
.iq-snap>*{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always}
`;
/** Keyframes for this feature. React hoists it into <head> once. */
export const Motion = () => <style href="iq-feed" precedence="default">{css}</style>;
