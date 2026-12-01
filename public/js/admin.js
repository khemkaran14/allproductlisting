(function () {
  'use strict';
  var sel = document.querySelector('[data-category-select]');
  var newCat = document.querySelector('[data-new-category]');
  if (sel && newCat) {
    var sync = function () { newCat.hidden = sel.value !== '__new'; };
    sel.addEventListener('change', sync); sync();
  }
  var input = document.querySelector('[data-cover-input]');
  var preview = document.querySelector('[data-cover-preview]');
  if (input && preview) {
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      if (!f) return;
      var img = document.createElement('img');
      img.className = 'cover-img'; img.alt = 'New cover preview';
      img.src = URL.createObjectURL(f);
      preview.innerHTML = ''; preview.appendChild(img);
    });
  }
})();
