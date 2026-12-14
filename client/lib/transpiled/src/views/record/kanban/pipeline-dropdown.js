define("views/record/kanban/pipeline-dropdown", ["exports", "view", "di", "theme-manager"], function (_exports, _view, _di, _themeManager) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _view = _interopRequireDefault(_view);
  _themeManager = _interopRequireDefault(_themeManager);
  var _View, _staticBlock;
  let _init_themeManager, _init_extra_themeManager;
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
  class KanbanPipelineDropdownView extends (_View = _view.default) {
    // language=Handlebars
    templateContent = `
        <button
            class="btn btn-text dropdown-toggle btn-s-wide"
            data-toggle="dropdown"
            title="{{translate 'pipeline' category='fields'}}"
        >
            {{~#if 0}}{{/if~}}
            <span
                class="color-icon fas fa-square text-soft"
                style=" {{#if color}} color: {{color}} {{/if}} "
            ></span>
            <span>{{name}}</span>
            <span class="caret"></span>
        </button>
        <ul class="dropdown-menu">
            {{#each pipelines}}
                <li>
                    <a
                        role="button"
                        data-id="{{id}}"
                        data-action="selectPipeline"
                    >

                        {{#if selected}}
                            <span class="fas fa-check check-icon pull-right"></span>
                        {{/if}}
                        <div class="{{#if active}} text-bold text-soft{{/if}}">
                            {{~#if 0}}{{/if~}}
                            <span
                                class="color-icon fas fa-square text-soft"
                                style="
                                    {{#if color}} color: {{color}}; {{/if}}
                                    padding-right: var(--4px);
                                "
                            ></span>
                            {{name}}
                        </div>
                    </a>
                </li>
            {{/each}}
        </ul>
    `;

    /**
     * @private
     * @type {ThemeManager}
     */
    themeManager = _init_themeManager(this);

    /**
     * @private
     * @type {Record<string, number|null>}
     */
    colorMap = void _init_extra_themeManager(this);

    /**
     *
     * @param {{
     *     state: {
     *         pipelineId: string,
     *         pipelines: {
     *             id: string,
     *             name: string,
     *             color: number|null,
     *         }[],
     *     },
     *     onChange: function(string),
     * }} options
     */
    constructor(options) {
      super(options);
      this.options = options;

      /** @private */
      this.state = options.state;
    }
    data() {
      const id = this.state.pipelineId;
      const name = this.state.pipelines.find(it => it.id === id)?.name;
      const color = id ? this.colorMap[id] : null;
      const pipelines = this.state.pipelines.map(it => ({
        ...it,
        selected: id === it.id,
        color: this.colorMap[it.id] ?? null
      }));
      return {
        name: name ?? id,
        pipelines: pipelines,
        color: color ?? null
      };
    }
    setup() {
      this.addActionHandler('selectPipeline', (e, target) => this.selectPipeline(target.dataset.id));

      /** @type {string[]} */
      const colors = this.themeManager.getParam('chartColorList') || [];
      this.colorMap = this.state.pipelines.reduce((o, it) => {
        let color = null;
        if (it.color != null) {
          color = colors[it.color] ?? null;
        }
        o[it.id] = color;
        return o;
      }, {});
    }

    /**
     * @private
     * @param {string} id
     */
    selectPipeline(id) {
      if (this.state.pipelineId === id) {
        return;
      }
      this.options.onChange(id);
    }
    static #_ = _staticBlock = () => [_init_themeManager, _init_extra_themeManager] = _applyDecs(this, [], [[(0, _di.inject)(_themeManager.default), 0, "themeManager"]], 0, void 0, _View).e;
  }
  _exports.default = KanbanPipelineDropdownView;
  _staticBlock();
});
//# sourceMappingURL=pipeline-dropdown.js.map ;