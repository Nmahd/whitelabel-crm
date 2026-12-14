define("helpers/field/cascade-links", ["exports", "di", "metadata"], function (_exports, _di, _metadata) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _metadata = _interopRequireDefault(_metadata);
  var _staticBlock;
  let _init_metadata, _init_extra_metadata;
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
  // noinspection JSUnusedGlobalSymbols
  class CascadeLinksHelper {
    /**
     * @type {Metadata}
     * @private}
     */
    metadata = _init_metadata(this);

    /**
     * @param {{
     *     model: import('model').default,
     *     foreignEntityType: string,
     *     items: {
     *         localField: string,
     *         foreignField: string,
     *         matchRequired: boolean,
     *     }[],
     * }} options
     */
    constructor(options) {
      _init_extra_metadata(this);
      this.options = options;
      this.model = options.model;
    }

    /**
     * @private
     * @param {
     *     {
     *         localField: string,
     *         foreignField: string,
     *         matchRequired: boolean,
     *     }
     * } item
     * @param {string|null} targetEntityType
     * @return {{id: string, entityType: string, name: string}[]|null}
     */
    prepareItemEntries(item, targetEntityType) {
      const field = item.localField;
      const foreignField = item.foreignField;
      if (!field || !foreignField) {
        console.warn("Bad cascading fields definition.");
        return null;
      }
      const type = this.model.getFieldType(field);
      let entityType = this.model.getLinkParam(field, 'entity');

      /** @type {{id: string, entityType: string, name: string}[]} */
      const entries = [];
      if (type === 'linkParent') {
        entityType = this.model.get(field + 'Type');
      }
      if (!entityType) {
        return null;
      }
      if (targetEntityType !== entityType) {
        return null;
      }
      if (type === 'link' || type === 'linkParent' || type === 'linkOne') {
        const id = this.model.get(field + 'Id');
        const name = this.model.get(field + 'Name');
        if (!id) {
          return null;
        }
        entries.push({
          id,
          entityType,
          name
        });
      } else if (type === 'linkMultiple') {
        /** @type {string[]} */
        const ids = this.model.get(field + 'Ids') ?? [];
        const names = this.model.get(field + 'Names') ?? {};
        entries.push(...ids.map(id => ({
          id,
          entityType,
          name: names[id]
        })));
      } else {
        return null;
      }
      return entries;
    }

    /**
     * @return {Object.<string, import('search-manager').AdvancedFilter>}
     */
    prepareFilters() {
      /**
       * @param {{localField: string, foreignField: string, matchRequired: boolean}} item
       * @return {Object.<string, import('search-manager').AdvancedFilter>|null}
       */
      const prepareItem = item => {
        const field = item.localField;
        const foreignField = item.foreignField;
        if (!field || !foreignField) {
          console.warn("Bad cascading fields definition.");
          return null;
        }
        const linkEntityType = this.getLinkEntityType(foreignField);
        const foreignType = this.getForeignType(foreignField);
        const entries = this.prepareItemEntries(item, linkEntityType);
        if (entries === null || !entries.length) {
          return null;
        }
        if (foreignType === 'link' || foreignType === 'linkOne') {
          if (entries.length > 1) {
            return {
              [foreignField]: {
                type: 'in',
                attribute: foreignField + 'Id',
                value: entries.map(it => it.id),
                data: {
                  type: 'isOneOf',
                  oneOfIdList: entries.map(it => it.id),
                  oneOfNameHash: entries.reduce((p, it) => {
                    p[it.id] = it.name;
                    return p;
                  }, {})
                }
              }
            };
          }
          return {
            [foreignField]: {
              type: 'equals',
              attribute: foreignField + 'Id',
              value: entries[0].id,
              data: {
                type: 'equals',
                idValue: entries[0].id,
                nameValue: entries[0].name
              }
            }
          };
        }
        if (foreignType === 'linkMultiple') {
          return {
            [foreignField]: {
              type: 'linkedWithAll',
              attribute: foreignField,
              value: entries.map(it => it.id),
              data: {
                type: 'allOf',
                nameHash: entries.reduce((p, it) => {
                  p[it.id] = it.name;
                  return p;
                }, {})
              }
            }
          };
        }

        // Not supported.
        if (foreignType === 'linkParent') {
          if (entries.length > 1) {
            console.warn("Cascading fields do not support multiple matches for link-parent filters.");
            return null;
          }
          return {
            [foreignField]: {
              type: 'and',
              attribute: foreignField + 'Id',
              value: [{
                type: 'equals',
                field: foreignField + 'Id',
                value: entries[0].id
              }, {
                type: 'equals',
                field: foreignField + 'Type',
                value: entries[0].entityType
              }],
              data: {
                type: 'is',
                idValue: entries[0].id,
                nameValue: entries[0].name,
                typeValue: entries[0].entityType
              }
            }
          };
        }
        return null;
      };
      const output = {};
      for (const item of this.options.items) {
        const itemOutput = prepareItem(item);
        if (itemOutput === null && item.matchRequired) {
          return {
            id: {
              type: 'isNull',
              attribute: 'id',
              data: {
                type: 'isEmpty'
              }
            }
          };
        }
        Object.assign(output, itemOutput);
      }
      return output;
    }

    /**
     * @return {Object.<string, unknown>}
     */
    prepareCreateAttributes() {
      const attributes = {};

      /**
       * @param {{localField: string, foreignField: string, matchRequired: boolean}} item
       * @return {Object.<string, *>}
       */
      const prepareItem = item => {
        const field = item.localField;
        const foreignField = item.foreignField;
        if (!field || !foreignField) {
          console.warn("Bad cascading fields definition.");
          return null;
        }
        const linkEntityType = this.getLinkEntityType(foreignField);
        const foreignType = this.getForeignType(foreignField);
        const entries = this.prepareItemEntries(item, linkEntityType);
        if (entries === null || !entries.length) {
          return null;
        }
        if (foreignType === 'link' || foreignType === 'linkOne') {
          return {
            [foreignField + 'Id']: entries[0].id,
            [foreignField + 'Name']: entries[0].name
          };
        }
        if (foreignType === 'linkMultiple') {
          return {
            [foreignField + 'Ids']: entries.map(it => it.id),
            [foreignField + 'Names']: entries.reduce((p, it) => {
              p[it.id] = it.name;
              return p;
            }, {})
          };
        }

        // Not supported.
        if (foreignType === 'linkParent') {
          return {
            [foreignField + 'Id']: entries[0].id,
            [foreignField + 'Name']: entries[0].name,
            [foreignField + 'Type']: entries[0].entityType
          };
        }
      };
      for (const item of this.options.items) {
        const itemOutput = prepareItem(item);
        if (itemOutput === null && item.matchRequired) {
          continue;
        }
        Object.assign(attributes, itemOutput);
      }
      return attributes;
    }

    /**
     * @private
     * @param {string} foreignField
     * @return {string|null}
     */
    getLinkEntityType(foreignField) {
      return this.metadata.get(`entityDefs.${this.options.foreignEntityType}.links.${foreignField}.entity`);
    }

    /**
     * @private
     * @param {string} foreignField
     * @return {string|null}
     */
    getForeignType(foreignField) {
      return this.metadata.get(`entityDefs.${this.options.foreignEntityType}.fields.${foreignField}.type`);
    }
    static #_ = _staticBlock = () => [_init_metadata, _init_extra_metadata] = _applyDecs(this, [], [[(0, _di.inject)(_metadata.default), 0, "metadata"]]).e;
  }
  _exports.default = CascadeLinksHelper;
  _staticBlock();
});
//# sourceMappingURL=cascade-links.js.map ;