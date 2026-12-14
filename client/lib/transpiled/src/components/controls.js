define("components/controls", ["exports", "language", "di", "bullbone"], function (_exports, _language, _di, _bullbone) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.DropdownItemComponent = _exports.ButtonComponent = void 0;
  _language = _interopRequireDefault(_language);
  var _staticBlock, _staticBlock2;
  let _init_language, _init_extra_language, _init_language2, _init_extra_language2;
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
   * @experimental
   * @since 10.0.0
   */
  class ButtonComponent {
    language = _init_language(this);
    constructor(options) {
      _init_extra_language(this);
      this.options = options;
    }
    node() {
      const classes = {
        'btn': true,
        'disabled': this.options.disabled === true,
        'hidden': this.options.hidden === true,
        'action': this.options.action != null
      };
      const style = this.options.style ?? 'default';
      classes['btn-' + style] = true;
      if (this.options.className) {
        this.options.className.split(' ').forEach(it => classes[it.trim()] = true);
      }
      const tag = this.options.link ? 'a' : 'button';
      const attrs = {};
      if (this.options.link) {
        attrs.href = this.options.link;
      } else {
        attrs.type = 'button';
      }
      if (this.options.disabled) {
        attrs.disabled = 'disabled';
      }
      if (this.options.title) {
        attrs.title = this.options.title;
      }
      if (!this.options.title && this.options.titleTranslation) {
        attrs.title = this.language.translatePath(this.options.titleTranslation);
      }
      const {
        content,
        props
      } = prepareItemContent(this.options, this.language);
      const on = {};
      if (this.options.onClick) {
        on.click = event => this.options.onClick(event);
      }
      return (0, _bullbone.h)(tag, {
        key: this.options.name ?? undefined,
        class: classes,
        attrs: attrs,
        dataset: {
          ...this.options.data,
          name: this.options.name ?? undefined,
          action: this.options.action ?? undefined
        },
        props,
        on: on
      }, content);
    }
    static #_ = _staticBlock = () => [_init_language, _init_extra_language] = _applyDecs(this, [], [[(0, _di.inject)(_language.default), 0, "language"]]).e;
  }

  /**
   * @internal
   * @experimental
   * @since 10.0.0
   */
  _exports.ButtonComponent = ButtonComponent;
  _staticBlock();
  class DropdownItemComponent {
    language = _init_language2(this);
    constructor(options) {
      _init_extra_language2(this);
      this.options = options;
    }
    node() {
      const classes = {
        'disabled': this.options.disabled === true,
        'hidden': this.options.hidden === true,
        'action': this.options.action != null
      };
      if (this.options.className) {
        this.options.className.split(' ').forEach(it => classes[it.trim()] = true);
      }
      const attrs = {
        tabindex: 0
      };
      if (this.options.link) {
        attrs.href = this.options.link;
      }
      if (this.options.disabled) {
        attrs.disabled = 'disabled';
      }
      if (this.options.title) {
        attrs.title = this.options.title;
      }
      if (!this.options.title && this.options.titleTranslation) {
        attrs.title = this.language.translatePath(this.options.titleTranslation);
      }
      const {
        content,
        props
      } = prepareItemContent(this.options, this.language, true);
      if (!this.options.link) {
        attrs.role = 'button';
      }
      const on = {};
      if (this.options.onClick) {
        on.click = event => this.options.onClick(event);
      }
      const a = (0, _bullbone.h)('a', {
        class: classes,
        attrs: attrs,
        dataset: {
          ...this.options.data,
          name: this.options.name ?? undefined,
          action: this.options.action ?? undefined
        },
        props: props,
        on: on
      }, content);
      return (0, _bullbone.h)('li', {
        key: this.options.name ?? undefined,
        class: {
          'disabled': this.options.disabled === true,
          'hidden': this.options.hidden === true
        }
      }, a);
    }
    static #_ = _staticBlock2 = () => [_init_language2, _init_extra_language2] = _applyDecs(this, [], [[(0, _di.inject)(_language.default), 0, "language"]]).e;
  }
  _exports.DropdownItemComponent = DropdownItemComponent;
  _staticBlock2();
  function prepareItemContent(options, language, isDropdownItem = false) {
    let content = null;
    const props = {};
    if (options.html) {
      props.innerHTML = options.html;
      if (options.iconHtml) {
        props.innerHTML = options.iconHtml + props.innerHTML;
      }
    } else {
      const label = options.label;
      let text = options.text ?? (options.labelTranslation ? language.translatePath(options.labelTranslation) : language.translate(label ?? '', 'labels', options.scope));
      let icon = null;
      if (options.iconHtml) {
        const div = document.createElement('div');
        div.innerHTML = options.iconHtml;
        icon = div.firstElementChild ? (0, _bullbone.toVNode)(div.firstElementChild) : null;
      } else if (options.iconClass) {
        icon = (0, _bullbone.h)('span', {
          props: {
            className: options.iconClass + ' item-icon'
          }
        });
      }
      if (isDropdownItem) {
        text = (0, _bullbone.h)('span', {
          props: {
            className: 'item-text'
          }
        }, text);
      } else {
        if (icon && text) {
          text = (0, _bullbone.h)('span', text);
        }
      }
      content = icon ? [icon, text] : text;
    }
    return {
      content,
      props
    };
  }
});
//# sourceMappingURL=controls.js.map ;