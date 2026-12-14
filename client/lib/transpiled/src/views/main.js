define("views/main", ["exports", "view", "di", "helpers/site/shortcut-manager", "utils"], function (_exports, _view, _di, _shortcutManager, _utils) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _view = _interopRequireDefault(_view);
  _shortcutManager = _interopRequireDefault(_shortcutManager);
  _utils = _interopRequireDefault(_utils);
  var _View, _staticBlock;
  let _init_shortcutManager, _init_extra_shortcutManager;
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
   * A top-right menu item (button or dropdown action).
   * Handled by a class method `action{Action}`, a click handler or a handler class.
   */

  /**
   * Options.
   */

  /**
   * A base main view. The detail, edit, list views to be extended from.
   */
  class MainView extends (_View = _view.default) {
    /**
     * A scope name.
     */
    scope = '';

    /**
     * A name.
     */
    name = '';

    /**
     * Top-right menu definitions.
     *
     * @internal
     */

    //private $headerActionsContainer: JQuery

    /**
     * A shortcut-key => action map.
     */
    shortcutKeys = null;
    shortcutManager = _init_shortcutManager(this);

    /**
     * @internal
     */
    lastUrl = (_init_extra_shortcutManager(this), null);
    headerActionItemTypeList = ['buttons', 'dropdown', 'actions'];
    /**
     * A root URL.
     */
    rootUrl = null;
    _reRenderHeaderOnSync = false;
    menuDisabled = false;
    init() {
      this.scope = this.options.scope ?? this.scope;
      let menu = {};
      this.options.params = this.options.params ?? {};
      if (this.name && this.scope) {
        const key = `clientDefs.${this.scope}.menu.${_utils.default.lowerCaseFirst(this.name)}`;
        menu = this.getMetadata().get(key) ?? {};
      }
      menu = _utils.default.cloneDeep(menu);
      let globalMenu = {};
      if (this.name) {
        const key = `clientDefs.Global.menu.${_utils.default.lowerCaseFirst(this.name)}`;
        globalMenu = _utils.default.cloneDeep(this.getMetadata().get(key) ?? {});
      }
      this._reRenderHeaderOnSync = false;
      this._menuHandlers = {};
      this.menu = menu;
      this.headerActionItemTypeList.forEach(type => {
        let itemList = (menu[type] ?? []).concat(globalMenu[type] ?? []);
        if (type === 'buttons') {
          itemList = itemList.sort((a, b) => {
            return (a.index ?? 0) - (b.index ?? 0);
          });
        }
        menu[type] = itemList;
        itemList.forEach(item => {
          const viewObject = this;
          if (!item.hander && item.data?.handler) {
            item.handler = item.data.handler;
          }

          // @todo Set _reRenderHeaderOnSync to true if `acl` is set `ascScope` is not set?
          //     Set _reRenderHeaderOnSync in `addMenuItem` method.

          if ((item.initFunction || item.checkVisibilityFunction) && item.handler) {
            this.wait(new Promise(resolve => {
              const handler = item.handler || item.data.handler;
              Espo.loader.require(handler, Handler => {
                const handler = new Handler(viewObject);
                const name = item.name || item.action;
                if (name) {
                  this._menuHandlers[name] = handler;
                }
                if (item.initFunction) {
                  handler[item.initFunction].call(handler);
                }
                if (item.checkVisibilityFunction && this.model) {
                  this._reRenderHeaderOnSync = true;
                }
                resolve(undefined);
              });
            }));
          }
        });
      });
      if (this.model) {
        this.whenReady().then(() => {
          if (!this._reRenderHeaderOnSync) {
            return;
          }
          this.listenTo(this.model, 'sync', () => {
            this.reRenderHeader();
          });
        });
      }
      this.updateLastUrl();
      if (this.shortcutKeys) {
        this.shortcutKeys = _utils.default.cloneDeep(this.shortcutKeys);
      } else {
        this.shortcutKeys = {};
      }
      this.addHandler('click', '.action', (event, target) => {
        _utils.default.handleAction(this, event, target, {
          actionItems: [...this.menu.buttons, ...this.menu.dropdown],
          className: 'main-header-manu-action'
        });
      });
    }
    reRenderHeader() {
      this.getHeaderView()?.reRender({
        buffer: true,
        force: true
      });
    }
    initShortcuts() {
      if (!this.shortcutKeys) {
        return;
      }
      this.shortcutManager.add(this, this.shortcutKeys);
      this.once('remove', () => {
        this.shortcutManager.remove(this);
      });
    }
    setupFinal() {
      this.initShortcuts();
    }

    /**
     * Update a last history URL.
     */
    updateLastUrl() {
      this.lastUrl = this.getRouter().getCurrentUrl();
    }

    /**
     * @internal
     */
    getMenu() {
      if (this.menuDisabled || !this.menu) {
        return {};
      }
      const menu = {};
      this.headerActionItemTypeList.forEach(type => {
        (this.menu[type] || []).forEach(item => {
          if (item === false) {
            menu[type].push(false);
            return;
          }
          item = _utils.default.clone(item);
          menu[type] = menu[type] || [];
          if (!_utils.default.checkActionAvailability(this.getHelper(), item)) {
            return;
          }
          if (!_utils.default.checkActionAccess(this.getAcl(), this.model || this.scope, item)) {
            return;
          }
          if (item.accessDataList) {
            if (!_utils.default.checkAccessDataList(item.accessDataList, this.getAcl(), this.getUser())) {
              return;
            }
          }
          item.name = item.name ?? item.action ?? null;
          item.action = item.action ?? null;
          if (item.name && this._menuHandlers[item.name] && item.checkVisibilityFunction) {
            const handler = this._menuHandlers[item.name];
            if (!handler[item.checkVisibilityFunction](item.name)) {
              return;
            }
          }
          menu[type].push(item);
        });
      });
      return menu;
    }

    /**
     * Get a header HTML. To be overridden.
     *
     * @returns HTML.
     */
    getHeader() {
      return '';
    }

    /**
     * Build a header HTML. To be called from the #getHeader method.
     * Beware of XSS.
     *
     * @param itemList A breadcrumb path. Like: Account > Name > edit.
     * @returns HTML
     */
    buildHeaderHtml(itemList) {
      const $itemList = itemList.map(item => {
        return $('<div>').addClass('breadcrumb-item').append(item);
      });
      const $div = $('<div>').addClass('header-breadcrumbs');
      $itemList.forEach(($item, i) => {
        $div.append($item);
        if (i === $itemList.length - 1) {
          return;
        }
        $div.append($('<div>').addClass('breadcrumb-separator').append($('<span>')));
      });
      return $div.get(0)?.outerHTML;
    }

    /**
     * Get an icon HTML.
     *
     * @returns HTML
     */
    getHeaderIconHtml() {
      return this.getHelper().getScopeColorIconHtml(this.scope);
    }

    // noinspection JSUnusedGlobalSymbols
    /**
     * Action 'showModal'.
     *
     * @internal
     */
    async actionShowModal(data) {
      const viewName = data.view;
      if (!viewName) {
        return;
      }
      const view = await this.createView('modal', viewName, {
        model: this.model,
        collection: this.collection
      });
      this.listenTo(view, 'after:save', () => {
        if (this.model) {
          this.model.fetch();
        }
        if (this.collection) {
          this.collection.fetch();
        }
      });
      await view.render();
    }

    /**
     * Update a menu item.
     *
     * @param  name An item name.
     * @param item New item definitions to write.
     *
     * @since 8.2.0
     */
    updateMenuItem(name, item) {
      const actionItem = this._getHeaderActionItem(name);
      if (!actionItem) {
        return;
      }
      for (const key in item) {
        actionItem[key] = item[key];
      }
      this.getHeaderView()?.reRenderButtons();
    }

    /**
     * Add a menu item.
     *
     * @param type A type.
     * @param item Item definitions.
     * @param toBeginning To beginning.
     */
    addMenuItem(type, item, toBeginning = false) {
      const list = this.menu[type];
      if (item) {
        item.name = item.name ?? item.action ?? _utils.default.generateId();
        const name = item.name;
        const index = list.findIndex(it => (it || {}).name === name);
        if (~index) {
          list.splice(index, 1);
        }
      }
      if (type === 'buttons' && item) {
        const itemIndex = item.index ?? 0;
        if (toBeginning) {
          const index = list.findIndex(it => ((it || {}).index ?? 0) >= itemIndex);
          if (index === -1) {
            itemIndex < (list[list.length - 1]?.index ?? 0) ? list.unshift(item) : list.push(item);
          } else {
            list.splice(index, 0, item);
          }
        } else {
          const index = list.length - list.slice().reverse().findIndex(it => ((it || {}).index ?? 0) <= itemIndex);
          if (index === list.length + 1) {
            itemIndex < (list[0]?.index ?? 0) ? list.unshift(item) : list.push(item);
          } else {
            list.splice(index, 0, item);
          }
        }
      }
      if (type !== 'buttons') {
        const list = this.menu[type];
        toBeginning ? list.unshift(item) : list.push(item);
      }
      this.getHeaderView()?.reRenderButtons();
    }

    /**
     * Remove a menu item.
     *
     * @param name An item name.
     */
    removeMenuItem(name) {
      let index = -1;
      let type = false;
      this.headerActionItemTypeList.forEach(t => {
        (this.menu[t] ?? []).forEach((item, i) => {
          item = item || {};
          if (item.name === name) {
            index = i;
            type = t;
          }
        });
      });
      if (~index && type) {
        const items = this.menu[type];
        items.splice(index, 1);
      }
      this.getHeaderView()?.reRenderButtons();
    }

    /**
     * Disable a menu item.
     *
     * @param name A name.
     */
    disableMenuItem(name) {
      const item = this._getHeaderActionItem(name);
      if (item) {
        item.disabled = true;
      }
      this.getHeaderView()?.reRenderButtons();
    }

    /**
     * Enable a menu item.
     *
     * @param name A name.
     */
    enableMenuItem(name) {
      const item = this._getHeaderActionItem(name);
      if (item) {
        item.disabled = false;
      }
      this.getHeaderView()?.reRenderButtons();
    }

    // noinspection JSUnusedGlobalSymbols
    /**
     * Action 'navigateToRoot'.
     *
     * @param data
     * @param event
     */
    actionNavigateToRoot(data, event) {
      // noinspection BadExpressionStatementJS
      data;
      event.stopPropagation();
      this.getRouter().checkConfirmLeaveOut(() => {
        const rootUrl = this.rootUrl ?? this.options.rootUrl ?? this.options.params?.rootUrl ?? `#${this.scope}`;
        this.getRouter().navigate(rootUrl, {
          trigger: true,
          isReturn: true
        });
      });
    }
    _getHeaderActionItem(name) {
      for (const type of this.headerActionItemTypeList) {
        if (!this.menu[type]) {
          continue;
        }
        for (const item of this.menu[type]) {
          if (item && item.name === name) {
            return item;
          }
        }
      }
      return undefined;
    }

    /**
     * Hide a menu item.
     *
     * @param name A name.
     */
    hideHeaderActionItem(name) {
      const item = this._getHeaderActionItem(name);
      if (item) {
        item.hidden = true;
      }
      this.getHeaderView()?.reRenderButtons();
    }

    /**
     * Show a hidden menu item.
     *
     * @param name A name.
     */
    async showHeaderActionItem(name) {
      const item = this._getHeaderActionItem(name);
      if (item) {
        item.hidden = false;
      }
      await this.getHeaderView()?.reRenderButtons();
      this.getHeaderView()?.trigger('action-item-update');
    }
    getHeaderView() {
      return this.getView('header');
    }
    /**
     * Called when a stored view is reused (by the controller).
     *
     * @param params Routing params.
     */
    setupReuse(params) {
      // noinspection BadExpressionStatementJS
      params;
      this.initShortcuts();
    }
    updatePageTitle() {}
    static #_ = _staticBlock = () => [_init_shortcutManager, _init_extra_shortcutManager] = _applyDecs(this, [], [[(0, _di.inject)(_shortcutManager.default), 0, "shortcutManager"]], 0, void 0, _View).e;
  }
  _staticBlock();
  var _default = _exports.default = MainView;
});
//# sourceMappingURL=main.js.map ;