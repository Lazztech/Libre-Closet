// Android Chrome keeps the native <datalist> suggestion popup open after a
// suggestion is picked. Blur the input once its value matches an option so
// the popup closes (fixes #160).
(function () {
  function matches(input) {
    var list = input.list;
    if (!list) return false;
    return Array.prototype.some.call(list.options, function (o) {
      return o.value === input.value;
    });
  }

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!(t instanceof HTMLInputElement) || !t.list) return;
    // Typed characters fire InputEvent with inputType 'insertText'; a pick from
    // the list fires 'insertReplacementText' or a plain Event without inputType.
    if (e.inputType === 'insertText' || e.inputType === 'deleteContentBackward') return;
    if (matches(t)) t.blur();
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t instanceof HTMLInputElement && t.list && matches(t)) t.blur();
  });
})();
