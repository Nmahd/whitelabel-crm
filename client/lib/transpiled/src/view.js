define("view", ["exports", "bullbone", "ui"], function (_exports, _bullbone, _ui) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _ui = _interopRequireDefault(_ui);
  function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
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

  /**
   * @param {MouseEvent} event DOM event.
   * @param {HTMLElement} includeInactive A target element.
   */

  /**
   * A base view. All views should extend this class.
   *
   * @see https://docs.espocrm.com/development/view/
   */
  class View extends _bullbone.View {
    /**
     * A model.
     */

    /**
     * A collection.
     */

    /**
     * Options.
     */

    /**
     * @param options Options.
     */
    constructor(options = {}) {
      super(options);
      if (options.model) {
        this.model = options.model;
      }
      if (options.collection) {
        this.collection = options.collection;
      }
    }

    // noinspection JSUnusedGlobalSymbols
    /**
     * When the view is ready. Can be useful to prevent race condition when re-initialization is needed
     * in-between initialization and render.
     *
     * @todo Move to Bull.View.
     */
    whenReady() {
      if (this.isReady) {
        return Promise.resolve();
      }
      return new Promise(resolve => {
        this.once('ready', () => resolve());
      });
    }

    /**
     * Add a DOM click event handler for a target defined by `data-action="{name}"` attribute.
     *
     * @param action An action name.
     * @param handler A handler.
     */
    addActionHandler(action, handler) {
      // The key should be in sync with one in Utils.handleAction.
      const fullAction = `click [data-action="${action}"]`;
      this.events[fullAction] = e => {
        // noinspection JSUnresolvedReference
        handler.call(this, e.originalEvent, e.currentTarget);
      };
    }

    /**
     * Escape a string.
     */
    escapeString(string) {
      return Handlebars.Utils.escapeExpression(string);
    }

    /**
     * Show a notify-message.
     *
     * @deprecated Use `Espo.Ui.notify`.
     * @param {string|false} label
     * @param {string} [type]
     * @param {number} [timeout]
     * @param {string} [scope]
     */
    notify(label, type, timeout, scope) {
      if (!label) {
        // @ts-ignore
        _ui.default.notify(false);
        return;
      }
      let timeoutInternal = timeout || 2000;
      if (!type) {
        timeoutInternal = undefined;
      }
      const text = this.getLanguage().translate(label, 'labels', scope || undefined);

      // @ts-ignore
      _ui.default.notify(text, type, timeoutInternal);
    }

    /**
     * Get a view-helper.
     */
    getHelper() {
      return this._helper;
    }

    /**
     * Get a current user.
     */
    getUser() {
      // @ts-ignore
      return this._helper.user;
    }

    /**
     * Get the preferences.
     */
    getPreferences() {
      // @ts-ignore
      return this._helper.preferences;
    }

    /**
     * Get the config.
     */
    getConfig() {
      // @ts-ignore
      return this._helper.settings;
    }

    /**
     * Get the ACL.
     */
    getAcl() {
      // @ts-ignore
      return this._helper.acl;
    }

    /**
     * Get the model factory.
     */
    getModelFactory() {
      // @ts-ignore
      return this._helper.modelFactory;
    }

    /**
     * Get the collection factory.
     */
    getCollectionFactory() {
      // @ts-ignore
      return this._helper.collectionFactory;
    }

    /**
     * Get the router.
     */
    getRouter() {
      // @ts-ignore
      return this._helper.router;
    }

    /**
     * Get the storage-util.
     */
    getStorage() {
      // @ts-ignore
      return this._helper.storage;
    }

    /**
     * Get the session-storage-util.
     */
    getSessionStorage() {
      // @ts-ignore
      return this._helper.sessionStorage;
    }

    /**
     * Get the language-util.
     */
    getLanguage() {
      // @ts-ignore
      return this._helper.language;
    }

    /**
     * Get metadata.
     */
    getMetadata() {
      // @ts-ignore
      return this._helper.metadata;
    }

    /**
     * Get the cache-util.
     */
    getCache() {
      // @ts-ignore
      return this._helper.cache;
    }

    /**
     * Get the date-time util.
     */
    getDateTime() {
      // @ts-ignore
      return this._helper.dateTime;
    }

    /**
     * Get the number-util.
     */
    getNumberUtil() {
      // @ts-ignore
      return this._helper.numberUtil;
    }

    /**
     * Get the field manager.
     */
    getFieldManager() {
      // @ts-ignore
      return this._helper.fieldManager;
    }

    /**
     * Get the base-controller.
     *
     * @internal
     */
    getBaseController() {
      // @ts-ignore
      return this._helper.baseController;
    }

    /**
     * Get the theme manager.
     */
    getThemeManager() {
      // @ts-ignore
      return this._helper.themeManager;
    }

    /**
     * Update a page title. Supposed to be overridden if needed.
     */
    updatePageTitle() {
      const title = this.getConfig().get('applicationName') || 'EspoCRM';
      this.setPageTitle(title);
    }

    /**
     * Set a page title.
     *
     * @param title A title.
     */
    setPageTitle(title) {
      this.getHelper().pageTitle.setTitle(title);
    }

    /**
     * Translate a label.
     *
     * @param label Label.
     * @param [category='labels'] Category.
     * @param [scope='Global'] Scope.
     * @returns {string}
     */
    translate(label, category, scope) {
      return this.getLanguage().translate(label, category, scope);
    }

    /**
     * Get a base path.
     */
    getBasePath() {
      // @ts-ignore
      return this._helper.basePath || '';
    }

    /**
     * Show a confirmation dialog.
     *
     * @param options A message or options.
     * @param [callback] A callback. Deprecated, use a promise.
     * @param [context] A context. Deprecated.
     * @returns {Promise} To be resolved if confirmed.
     */
    confirm(options, callback = undefined, context = undefined) {
      let message;
      let o;
      if (typeof options === 'string' || options instanceof String) {
        message = options.toString();
        o = {};
      } else {
        o = options ?? {};
        message = options.message;
      }
      if (message) {
        message = this.getHelper().transformMarkdownText(message, {
          linksInNewTab: true
        }).toString();
      }
      const confirmText = options.confirmText || this.translate('Yes');
      const confirmStyle = options.confirmStyle || null;
      const cancelText = options.cancelText || this.translate('Cancel');
      return _ui.default.confirm(message, {
        confirmText: confirmText,
        cancelText: cancelText,
        confirmStyle: confirmStyle ?? undefined,
        backdrop: 'backdrop' in o ? o.backdrop : true,
        isHtml: true,
        cancelCallback: options.cancelCallback
      }, callback, context);
    }
  }
  _exports.default = View;
});
//# sourceMappingURL=view.js.map ;