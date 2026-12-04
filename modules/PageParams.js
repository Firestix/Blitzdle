export const pageParams = new URLSearchParams(window.location.search);
console.log("pageParams:", [...pageParams.entries()].flat());