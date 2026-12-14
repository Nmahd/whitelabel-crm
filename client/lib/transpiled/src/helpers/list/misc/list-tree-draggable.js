define("helpers/list/misc/list-tree-draggable", ["exports", "@shopify/draggable", "di", "language"], function (_exports, _draggable, _di, _language) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _language = _interopRequireDefault(_language);
  var _staticBlock;
  let _init_language, _init_extra_language;
  /************************************************************************
   * This file is part of EspoCRM.
   *
   * EspoCRM – Open Source CRM application.
   * Copyright (C) 2014-2026 EspoCRM, Inc.
   * Website: https://www.espocrm.com
   *
   * This program is free software: you can redistribute it and/or modify
   * it under the terms of the GNU Affero General Public License as published by
   * the Free Software Foundation, either version 3 of the License, or
   * (at your option) any later version.
   *
   * This program is distributed in the hope that it will be useful,
   * but WITHOUT ANY WARRANTY; without even the implied warranty of
   * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
   * GNU Affero General Public License for more details.
   *
   * You should have received a copy of the GNU Affero General Public License
   * along with this program. If not, see <https://www.gnu.org/licenses/>.
   *
   * The interactive user interfaces in modified source and object code versions
   * of this program must display Appropriate Legal Notices, as required under
   * Section 5 of the GNU Affero General Public License version 3.
   *
   * In accordance with Section 7(b) of the GNU Affero General Public License version 3,
   * these Appropriate Legal Notices must retain the display of the "EspoCRM" word.
   ************************************************************************/
  function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
  function _applyDecs(n, o, i, a, c, u) { var s, f, l, p, d, m, h, v = Symbol.metadata || Symbol.for("Symbol.metadata"), g = Object.defineProperty, y = Object.create, b = [y(null), y(null)], w = o.length; function D(e, t, r) { return function (o, i) { t && (i = o, o = n); for (var a = 0; a < e.length; a++) i = e[a].apply(o, r ? [i] : []); return r ? i : o; }; } function j(e, t, r, n) { if ("function" != typeof e && (n || void 0 !== e)) throw new TypeError(t + " must " + (r || "be") + " a function" + (n ? "" : " or undefined")); return e; } function applyDec(e, r, n, o, i, a, c, u, l, p, d) { function m(e) { if (!d(e)) throw new TypeError("Attempted to access private element on non-instance"); } var h = [].concat(r[0]), v = r[3], y = !c, w = 1 === i, E = 3 === i, O = 4 === i, S = 2 === i; function T(t, r, n) { return function (o, i) { return r && (i = o, o = e), n && n(o), z[t].call(o, i); }; } if (!y) { var z = {}, A = [], I = E ? "get" : O || w ? "set" : "value"; if (l ? (p || w ? z = { get: _setFunctionName(function () { return v(this); }, o, "get"), set: function (e) { r[4](this, e); } } : z[I] = v, p || _setFunctionName(z[I], o, S ? "" : I)) : p || (z = Object.getOwnPropertyDescriptor(e, o)), !p && !l) { if ((f = b[+u][o]) && 7 !== (f ^ i)) throw Error("Decorating two elements with the same name (" + z[I].name + ") is not supported yet"); b[+u][o] = i < 3 ? 1 : i; } } for (var P = e, k = h.length - 1; k >= 0; k -= n ? 2 : 1) { var x = j(h[k], "A decorator", "be", !0), F = n ? h[k - 1] : void 0, H = {}, K = { kind: ["field", "accessor", "method", "getter", "setter", "class"][i], name: o, metadata: s, addInitializer: function (e, t) { if (e.v) throw new TypeError("attempted to call addInitializer after decoration was finished"); j(t, "An initializer", "be", !0), a.push(t); }.bind(null, H) }; if (y) f = x.call(F, P, K), H.v = 1, j(f, "class decorators", "return") && (P = f);else if (K.static = u, K.private = l, f = K.access = { has: l ? d.bind() : function (e) { return o in e; } }, O || (f.get = l ? S ? function (e) { return m(e), z.value; } : T("get", 0, m) : function (e) { return e[o]; }), S || E || (f.set = l ? T("set", 0, m) : function (e, t) { e[o] = t; }), P = x.call(F, w ? { get: z.get, set: z.set } : z[I], K), H.v = 1, w) { if ("object" == typeof P && P) (f = j(P.get, "accessor.get")) && (z.get = f), (f = j(P.set, "accessor.set")) && (z.set = f), (f = j(P.init, "accessor.init")) && A.unshift(f);else if (void 0 !== P) throw new TypeError("accessor decorators must return an object with get, set, or init properties or undefined"); } else j(P, (p ? "field" : "method") + " decorators", "return") && (p ? A.unshift(P) : z[I] = P); } return i < 2 && c.push(D(A, u, 1), D(a, u, 0)), p || y || (l ? w ? c.splice(-1, 0, T("get", u), T("set", u)) : c.push(S ? z[I] : j.call.bind(z[I])) : g(e, o, z)), P; } function E(e) { return g(e, v, { configurable: !0, enumerable: !0, value: s }); } return void 0 !== u && (s = u[v]), s = y(null == s ? null : s), d = [], m = function (e) { e && d.push(D(e)); }, h = function (t, o) { for (var a = 0; a < i.length; a++) { var u = i[a], s = u[1], f = 7 & s; if ((8 & s) == t && !f == o) { var m = u[2], h = !!u[3], v = 16 & s; applyDec(t ? n : n.prototype, u, v, h ? "#" + m : _toPropertyKey(m), f, f < 2 ? [] : t ? p = p || [] : l = l || [], d, !!t, h, o, t && h ? function (t) { return _checkInRHS(t) === n; } : c); } } }, h(8, 0), h(0, 0), h(8, 1), h(0, 1), m(l), m(p), f = d, w || E(n), { e: f, get c() { var e = []; return w && [E(n = applyDec(n, [o], a, n.name, 5, e)), D(e, 1)]; } }; }
  function _toPropertyKey(r) { var o = _toPrimitive(r, "string"); return "symbol" == typeof o ? o : o + ""; }
  function _toPrimitive(t, e) { if ("object" != typeof t || !t) return t; var r; if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) { var i = r.call(t, e || "default"); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === e ? String : Number)(t); }
  function _setFunctionName(e, t, n) { "symbol" == typeof t && (t = void 0 !== (t = t.description) ? "[" + t + "]" : ""); try { Object.defineProperty(e, "name", { configurable: !0, value: n ? n + " " + t : t }); } catch (e) {} return e; }
  function _checkInRHS(e) { if (Object(e) !== e) throw TypeError("right-hand side of 'in' should be an object, got " + (null !== e ? typeof e : "null")); return e; }
  /**
   * @internal
   */
  class ListTreeDraggableHelper {
    /**
     * @type {Language}
     */
    language = _init_language(this);

    /**
     * @private
     * @type {boolean}
     */
    blockDraggable = (_init_extra_language(this), false);

    /**
     * @private
     * {Draggable}
     */
    draggable;

    /**
     * @param {import('views/record/list-tree').default} view
     */
    constructor(view) {
      this.view = view;
    }
    destroy() {
      if (this.draggable) {
        this.draggable.destroy();
      }
    }
    init() {
      if (this.draggable) {
        this.draggable.destroy();
      }
      const draggable = this.draggable = new _draggable.Draggable(this.view.element, {
        distance: 8,
        draggable: '.list-group-item > .cell > [data-role="moveHandle"]',
        mirror: {
          cursorOffsetX: 5,
          cursorOffsetY: 5,
          appendTo: 'body'
        }
      });

      /** @type {HTMLElement[]} */
      let rows;
      /** @type {Map<HTMLElement, number>} */
      let levelMap;
      /** @type {HTMLElement|null} */
      let movedHandle = null;
      /** @type {HTMLElement|null} */
      let movedLink = null;
      /** @type {HTMLElement|null} */
      let movedFromLi = null;
      draggable.on('mirror:created', event => {
        const mirror = event.mirror;
        const source = event.source;
        const originalSource = event.originalSource;
        originalSource.style.display = '';
        source.style.display = 'none';
        mirror.style.display = 'block';
        mirror.style.cursor = 'grabbing';
        mirror.classList.add('draggable-helper', 'draggable-helper-transparent', 'text-info');
        mirror.classList.remove('link');
        mirror.style.pointerEvents = 'auto';
        mirror.removeAttribute('href');
        mirror.style.textDecoration = 'none';
        mirror.innerText = mirror.dataset.title;
      });
      draggable.on('mirror:move', event => {
        event.mirror.style.pointerEvents = 'auto';
      });
      draggable.on('drag:start', event => {
        if (this.blockDraggable) {
          event.cancel();
          return;
        }
        rows = Array.from(this.view.element.querySelectorAll('.list-group-tree > .list-group-item'));
        levelMap = new Map();
        rows.forEach(row => {
          let depth = 0;
          let current = row;
          while (current && current !== this.view.element) {
            current = current.parentElement;
            depth++;
          }
          levelMap.set(row, depth);
        });
        rows.sort((a, b) => levelMap.get(b) - levelMap.get(a));
        this.view.movedId = event.source.dataset.id;
        movedHandle = event.originalSource;
        movedFromLi = movedHandle.parentElement.parentElement;
        movedLink = movedHandle.parentElement.querySelector(`:scope > a.link`);
        movedLink.classList.add('text-info');
      });
      let overId = null;
      let overParentId = null;
      let isAfter = false;
      let wasOutOfSelf = false;
      draggable.on('drag:move', event => {
        isAfter = false;
        overId = null;
        let rowFound = null;
        for (const row of rows) {
          const rect = row.getBoundingClientRect();
          const isIn = rect.left < event.sensorEvent.clientX && rect.right > event.sensorEvent.clientX && rect.top < event.sensorEvent.clientY && rect.bottom >= event.sensorEvent.clientY;
          if (!isIn) {
            continue;
          }
          let itemId = row.dataset.id ?? null;
          let itemParentId = null;
          if (!itemId) {
            const parent = row.closest(`.list-group-item[data-id]`);
            if (parent instanceof HTMLElement) {
              // Over a plus row.
              itemParentId = parent.dataset.id;
            }
          }
          const itemIsAfter = event.sensorEvent.clientY - rect.top >= rect.bottom - event.sensorEvent.clientY;
          if (itemParentId && itemIsAfter) {
            continue;
          }
          if (itemId === this.view.movedId) {
            break;
          }
          if (movedFromLi.contains(row)) {
            break;
          }
          if (!itemId && !itemParentId) {
            continue;
          }
          if (itemParentId) {
            const parent = row.closest(`.list-group-item[data-id]`);
            if (parent) {
              /** @type {NodeListOf<HTMLElement>} */
              const items = parent.querySelectorAll(':scope > .children > .list > .list-group > [data-id]');
              if (items.length) {
                itemId = Array.from(items).pop().dataset.id;
                itemParentId = null;
              }
            }
          }
          isAfter = itemIsAfter;
          overParentId = itemParentId;
          overId = itemId;
          rowFound = row;
          break;
        }
        for (const row of rows) {
          row.classList.remove('border-top-highlighted');
          row.classList.remove('border-bottom-highlighted');
        }
        if (!rowFound) {
          return;
        }
        if (isAfter) {
          rowFound.classList.add('border-bottom-highlighted');
          rowFound.classList.remove('border-top-highlighted');
        } else {
          rowFound.classList.add('border-top-highlighted');
          rowFound.classList.remove('border-bottom-highlighted');
        }
      });
      draggable.on('drag:stop', async () => {
        const finalize = () => {
          if (movedLink) {
            movedLink.classList.remove('text-info');
          }
          rows.forEach(row => {
            row.classList.remove('border-bottom-highlighted');
            row.classList.remove('border-top-highlighted');
          });
          rows = undefined;
        };
        let moveType;
        let referenceId = overId;
        if (overParentId || overId) {
          if (overParentId) {
            moveType = 'into';
            referenceId = overParentId;
          } else if (isAfter) {
            moveType = 'after';
          } else {
            moveType = 'before';
          }
        }
        if (moveType) {
          this.blockDraggable = true;
          const movedId = this.view.movedId;
          const affectedId = referenceId;
          Espo.Ui.notifyWait();
          Espo.Ajax.postRequest(`${this.view.entityType}/action/move`, {
            id: this.view.movedId,
            referenceId: referenceId,
            type: moveType
          }).then(async () => {
            const promises = [];
            if (movedId) {
              promises.push(this.updateAfter(this.view, movedId));
            }
            if (affectedId) {
              promises.push(this.updateAfter(this.view, affectedId));
            }
            await Promise.all(promises);
            Espo.Ui.success(this.language.translate('Done'));
          }).finally(() => {
            this.blockDraggable = false;
            finalize();
          });
        }
        if (!moveType) {
          finalize();
        }
        this.view.movedId = null;
        movedHandle = null;
        movedFromLi = null;
        levelMap = undefined;
        overParentId = null;
        overId = null;
        isAfter = false;
        wasOutOfSelf = false;
      });
    }

    /**
     * @private
     * @param {ListTreeRecordView} view
     * @param {string} movedId
     * @return {Promise}
     */
    async updateAfter(view, movedId) {
      if (view.collection.has(movedId)) {
        const unfoldedIds = view.getItemViews().filter(view => view.isUnfolded && view.model).map(view => view.model.id);
        await view.collection.fetch({
          noRebuild: false
        });
        view.getItemViews().filter(view => view && view.model && unfoldedIds.includes(view.model.id)).forEach(view => view.unfold());
        return;
      }
      for (const subView of view.getItemViews()) {
        if (!subView.getChildrenView()) {
          continue;
        }
        await this.updateAfter(subView.getChildrenView(), movedId);
      }
    }
    static #_ = _staticBlock = () => [_init_language, _init_extra_language] = _applyDecs(this, [], [[(0, _di.inject)(_language.default), 0, "language"]]).e;
  }
  _exports.default = ListTreeDraggableHelper;
  _staticBlock();
});
//# sourceMappingURL=list-tree-draggable.js.map ;