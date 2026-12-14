define("ajax", ["exports", "jquery", "utils", "util/ajax"], function (_exports, _jquery, _utils, _ajax) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _jquery = _interopRequireDefault(_jquery);
  _utils = _interopRequireDefault(_utils);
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

  /** @module ajax */

  let isConfigured = false;
  let defaultTimeout;
  let apiUrl;
  let beforeSend;
  let onSuccess;
  let onError;
  let onTimeout;
  let onOffline;

  /**
   * Options.
   */

  const baseUrl = _utils.default.obtainBaseUrl();

  // noinspection JSUnusedGlobalSymbols
  /**
   * Functions for API HTTP requests.
   */
  const Ajax = {
    /**
     * Request.
     *
     * @param url An URL.
     * @param method An HTTP method.
     * @param {*} [data] Data.
     * @param [options] Options.
     * @returns {AjaxPromise<any>}
     */
    request: function (url, method, data = undefined, options = {}) {
      const timeout = 'timeout' in options ? options.timeout : defaultTimeout;
      const contentType = options.contentType || 'application/json';
      let body;
      if (options.data && !data) {
        data = options.data;
      }
      if (apiUrl) {
        url = _utils.default.trimSlash(apiUrl) + '/' + url;
      }
      if (!['GET', 'OPTIONS'].includes(method) && data) {
        body = data;
        if (contentType === 'application/json' && typeof data !== 'string') {
          body = JSON.stringify(data);
        }
      }
      if (method === 'GET' && data) {
        const part = _jquery.default.param(data);
        url.includes('?') ? url += '&' : url += '?';
        url += part;
      }
      const urlObj = new URL(baseUrl + url);
      const xhr = new _ajax.Xhr();
      if (timeout != null) {
        xhr.timeout = timeout;
      }
      xhr.open(method, urlObj);
      const headers = options.headers ?? {};
      const hasContentType = Object.keys(headers).find(it => it.toLowerCase() === 'content-type');
      if (!hasContentType) {
        xhr.setRequestHeader('Content-Type', contentType);
      }
      for (const key in headers) {
        xhr.setRequestHeader(key, headers[key]);
      }
      if (beforeSend) {
        beforeSend(xhr, options);
      }
      const promiseWrapper = {};
      const promise = new _ajax.AjaxPromise((resolve, reject) => {
        const onErrorGeneral = (isTimeout = false) => {
          if (options.error) {
            options.error(xhr, options);
          }

          // @ts-ignore
          reject(xhr, options);
          if (isTimeout) {
            if (onTimeout) {
              onTimeout(xhr, options);
            }
            return;
          }
          if (xhr.status === 0 && !navigator.onLine && onOffline) {
            onOffline();
            return;
          }
          if (onError) {
            onError(xhr, options);
          }
        };
        xhr.ontimeout = () => onErrorGeneral(true);
        xhr.onerror = () => onErrorGeneral();
        xhr.onload = () => {
          if (xhr.status >= 400) {
            onErrorGeneral();
            return;
          }
          let response = xhr.responseText;
          if ((options.dataType || 'json') === 'json') {
            try {
              response = JSON.parse(xhr.responseText);
            } catch (e) {
              console.error('Could not parse API response.');
              onErrorGeneral();
            }
          }
          if (options.success) {
            options.success(response);
          }
          onSuccess(xhr, options);
          if (options.resolveWithXhr) {
            response = xhr;
          }
          resolve(response);
        };
        xhr.send(body);
        if (promiseWrapper.promise) {
          promiseWrapper.promise.xhr = xhr;
          return;
        }
        promiseWrapper.xhr = xhr;
      });
      promiseWrapper.promise = promise;
      promise.xhr = promise.xhr ?? promiseWrapper.xhr ?? null;
      return promise;
    },
    /**
     * POST request.
     *
     * @param {string} url An URL.
     * @param [data] Data.
     * @param [options] Options.
     */
    postRequest: function (url, data, options) {
      if (data) {
        data = JSON.stringify(data);
      }
      return Ajax.request(url, 'POST', data, options);
    },
    /**
     * PATCH request.
     *
     * @param url An URL.
     * @param [data] Data.
     * @param [options] Options.
     */
    patchRequest: function (url, data = undefined, options) {
      if (data) {
        data = JSON.stringify(data);
      }
      return Ajax.request(url, 'PATCH', data, options);
    },
    /**
     * PUT request.
     *
     * @param url An URL.
     * @param [data] Data.
     * @param [options] Options.
     */
    putRequest: function (url, data = undefined, options) {
      if (data) {
        data = JSON.stringify(data);
      }
      return Ajax.request(url, 'PUT', data, options);
    },
    /**
     * DELETE request.
     *
     * @param url An URL.
     * @param [data] Data.
     * @param [options] Options.
     */
    deleteRequest: function (url, data, options) {
      if (data) {
        data = JSON.stringify(data);
      }
      return Ajax.request(url, 'DELETE', data, options);
    },
    /**
     * GET request.
     *
     * @param url An URL.
     * @param [data] Data.
     * @param [options] Options.
     */
    getRequest: function (url, data = undefined, options) {
      return Ajax.request(url, 'GET', data, options);
    },
    /**
     * @internal
     * @param options Options.
     */
    configure: function (options) {
      if (isConfigured) {
        throw new Error("Ajax is already configured.");
      }
      apiUrl = options.apiUrl;
      defaultTimeout = options.timeout;
      beforeSend = options.beforeSend;
      onSuccess = options.onSuccess;
      onError = options.onError;
      onTimeout = options.onTimeout;
      onOffline = options.onOffline;
      isConfigured = true;
    }
  };

  // @ts-ignore
  Espo.Ajax = Ajax;
  var _default = _exports.default = Ajax;
});
//# sourceMappingURL=ajax.js.map ;