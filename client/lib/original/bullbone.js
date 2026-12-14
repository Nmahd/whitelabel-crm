Espo.loader.setContextId('lib!bullbone');
(function (global, factory) {
    typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports, require('underscore'), require('jquery'), require('handlebars')) :
    typeof define === 'function' && define.amd ? define('bullbone', ['exports', 'underscore', 'jquery', 'handlebars'], factory) :
    (global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.bullbone = {}, global._, global.$, global.Handlebars));
})(this, (function (exports, _, $, Handlebars) { 'use strict';

    /**
     * Credits to Backbone.js.
     * Copyright (c) 2010-2022 Jeremy Ashkenas, DocumentCloud
     */

    /**
     * An Events mixin.
     *
     * @alias Bull.Events
     */
    const Events = {};

    if ('Backbone' in window) {
        /** For backward compatibility. */
        window.Backbone.Events = Events;
    }

    const eventSplitter = /\s+/;

    let _listening;

    const eventsApi = (iteratee, events, name, callback, opts) => {
        let i = 0, names;

        if (name && typeof name === 'object') {
            // Handle event maps.
            if (callback !== void 0 && 'context' in opts && opts.context === void 0) {
                opts.context = callback;
            }

            for (names = _.keys(name); i < names.length ; i++) {
                events = eventsApi(iteratee, events, names[i], name[names[i]], opts);
            }
        } else if (name && eventSplitter.test(name)) {
            // Handle space-separated event names by delegating them individually.
            for (names = name.split(eventSplitter); i < names.length; i++) {
                events = iteratee(events, names[i], callback, opts);
            }
        } else {
            // Finally, standard events.
            events = iteratee(events, name, callback, opts);
        }

        return events;
    };

    /**
     * Subscribe to an event.
     *
     * @param {string} name An event.
     * @param {import('./bull.view.js').EventsCallback} callback A callback.
     * @param {Object} [context] Deprecated.
     */
    Events.on = function (name, callback, context) {
        this._events = eventsApi(onApi, this._events || {}, name, callback, {
            context: context,
            ctx: this,
            listening: _listening,
        });

        if (_listening) {
            let listeners = this._listeners || (this._listeners = {});

            listeners[_listening.id] = _listening;
            // Allow the listening to use a counter, instead of tracking
            // callbacks for library interop
            _listening.interop = false;
        }
    };

    /**
     * Subscribe to an event of other object.
     *
     * @param {Object} other What to listen.
     * @param {string} name An event.
     * @param {import('./bull.view.js').EventsCallback} callback A callback.
     */
    Events.listenTo = function (other, name, callback) {
        if (!other) {
            return;
        }

        let id = other._listenId || (other._listenId = _.uniqueId('l'));
        let listeningTo = this._listeningTo || (this._listeningTo = {});
        let listening = _listening = listeningTo[id];

        // This object is not listening to any other events on `obj` yet.
        // Set up the necessary references to track the listening callbacks.
        if (!listening) {
            this._listenId || (this._listenId = _.uniqueId('l'));

            listening = _listening = listeningTo[id] = new Listening(this, other);
        }

        // Bind callbacks on obj.
        let error = tryCatchOn(other, name, callback, this);
        _listening = void 0;

        if (error) {
            throw error;
        }

        // If the target obj is not Backbone.Events, track events manually.
        if (listening.interop) {
            listening.on(name, callback);
        }
    };

    const onApi = (events, name, callback, options) => {
        if (callback) {
            let handlers = events[name] || (events[name] = []);
            let context = options.context, ctx = options.ctx, listening = options.listening;

            if (listening) {
                listening.count++;
            }

            handlers.push({callback: callback, context: context, ctx: context || ctx, listening: listening});
        }

        return events;
    };

    const tryCatchOn = (obj, name, callback, context) => {
        try {
            obj.on(name, callback, context);
        } catch (e) {
            return e;
        }
    };

    /**
     * Unsubscribe from an event or all events.
     *
     * @function off
     * @memberof Bull.Events
     * @param {string} [name] From a specific event.
     * @param {import('./bull.view.js').EventsCallback}[callback] From a specific callback.
     * @param {Object} [context] Deprecated.
     */
    Events.off = function(name, callback, context) {
        if (!this._events) {
            return;
        }

        this._events = eventsApi(offApi, this._events, name, callback, {
            context: context,
            listeners: this._listeners
        });
    };

    /**
     * Stop listening to other object. No arguments will remove all listeners.
     *
     * @param {Object} [other] To remove listeners to a specific object.
     * @param {string} [name] To remove listeners to a specific event.
     * @param {import('./bull.view.js').EventsCallback} [callback] To remove listeners to a specific callback.
     */
    Events.stopListening = function (other, name, callback) {
        let listeningTo = this._listeningTo;

        if (!listeningTo) {
            return;
        }

        let ids = other ? [other._listenId] : _.keys(listeningTo);

        for (let i = 0; i < ids.length; i++) {
            let listening = listeningTo[ids[i]];

            // If listening doesn't exist, this object is not currently
            // listening to obj. Break out early.
            if (!listening) {
                break;
            }

            listening.obj.off(name, callback, this);

            if (listening.interop) {
                listening.off(name, callback);
            }
        }

        if (_.isEmpty(listeningTo)) {
            this._listeningTo = void 0;
        }
    };

    const offApi = (events, name, callback, options) => {
        if (!events) {
            return;
        }

        let context = options.context, listeners = options.listeners;
        let i = 0, names;

        // Delete all event listeners and "drop" events.
        if (!name && !context && !callback) {
            for (names = _.keys(listeners); i < names.length; i++) {
                listeners[names[i]].cleanup();
            }

            return;
        }

        names = name ? [name] : _.keys(events);

        for (; i < names.length; i++) {
            name = names[i];
            let handlers = events[name];

            // Bail out if there are no events stored.
            if (!handlers) {
                break;
            }

            // Find any remaining events.
            let remaining = [];

            for (let j = 0; j < handlers.length; j++) {
                let handler = handlers[j];

                if (
                    callback && callback !== handler.callback &&
                    callback !== handler.callback._callback ||
                    context && context !== handler.context
                ) {
                    remaining.push(handler);
                } else {
                    let listening = handler.listening;

                    if (listening) {
                        listening.off(name, callback);
                    }
                }
            }

            // Replace events if there are any remaining.  Otherwise, clean up.
            if (remaining.length) {
                events[name] = remaining;
            } else {
                delete events[name];
            }
        }

        return events;
    };

    /**
     * Subscribe to an event. Fired once.
     *
     * @param {string} name An event.
     * @param {import('./bull.view.js').EventsCallback} callback A callback.
     * @param {Object} [context] Deprecated.
     */
    Events.once = function (name, callback, context) {
        // Map the event into a `{event: once}` object.
        let events = eventsApi(onceMap, {}, name, callback, this.off.bind(this));

        if (typeof name === 'string' && context == null) {
            callback = void 0;
        }

        this.on(events, callback, context);
    };

    /**
     * Subscribe to an event of other object. Fired once. Will be automatically unsubscribed on view removal.
     *
     * @param {Object} other What to listen.
     * @param {string} name An event.
     * @param {import('./bull.view.js').EventsCallback} callback A callback.
     */
    Events.listenToOnce = function (other, name, callback) {
        // Map the event into a `{event: once}` object.
        let events = eventsApi(onceMap, {}, name, callback, this.stopListening.bind(this, other));

        this.listenTo(other, events);
    };

    let onceMap = function (map, name, callback, offer) {
        if (callback) {
            let once = map[name] = _.once(function() {
                offer(name, once);
                callback.apply(this, arguments);
            });

            once._callback = callback;
        }

        return map;
    };

    /**
     * Trigger an event.
     *
     * @param {string} name An event.
     * @param {...*} parameters Arguments.
     */
    Events.trigger = function(name, ...parameters) {
        if (!this._events) {
            return;
        }

        let length = Math.max(0, arguments.length - 1);
        let args = Array(length);

        for (let i = 0; i < length; i++) {
            args[i] = arguments[i + 1];
        }

        eventsApi(triggerApi, this._events, name, void 0, args);
    };

    const triggerApi = (objEvents, name, callback, args) => {
        if (objEvents) {
            let events = objEvents[name];
            let allEvents = objEvents.all;

            if (events && allEvents) {
                allEvents = allEvents.slice();
            }

            if (events) {
                triggerEvents(events, args);
            }

            if (allEvents) {
                triggerEvents(allEvents, [name].concat(args));
            }
        }

        return objEvents;
    };

    const triggerEvents = (events, args) => {
        let ev,
            i = -1,
            l = events.length,
            a1 = args[0],
            a2 = args[1],
            a3 = args[2];

        switch (args.length) {
            case 0: while (++i < l) (ev = events[i]).callback.call(ev.ctx); return;
            case 1: while (++i < l) (ev = events[i]).callback.call(ev.ctx, a1); return;
            case 2: while (++i < l) (ev = events[i]).callback.call(ev.ctx, a1, a2); return;
            case 3: while (++i < l) (ev = events[i]).callback.call(ev.ctx, a1, a2, a3); return;
            default: while (++i < l) (ev = events[i]).callback.apply(ev.ctx, args); return;
        }
    };

    const Listening = function(listener, obj) {
        this.id = listener._listenId;
        this.listener = listener;
        this.obj = obj;
        this.interop = true;
        this.count = 0;
        this._events = void 0;
    };

    Listening.prototype.on = Events.on;

    Listening.prototype.off = function (name, callback) {
        let cleanup;

        if (this.interop) {
            this._events = eventsApi(offApi, this._events, name, callback, {
                context: void 0,
                listeners: void 0
            });

            cleanup = !this._events;
        } else {
            this.count--;

            cleanup = this.count === 0;
        }

        if (cleanup) {
            this.cleanup();
        }
    };

    Listening.prototype.cleanup = function () {
        delete this.listener._listeningTo[this.obj._listenId];

        if (!this.interop) {
            delete this.obj._listeners[this.id];
        }
    };

    function createElement(tagName, options) {
        return document.createElement(tagName, options);
    }
    function createElementNS(namespaceURI, qualifiedName, options) {
        return document.createElementNS(namespaceURI, qualifiedName, options);
    }
    function createDocumentFragment() {
        return parseFragment(document.createDocumentFragment());
    }
    function createTextNode(text) {
        return document.createTextNode(text);
    }
    function createComment(text) {
        return document.createComment(text);
    }
    function insertBefore(parentNode, newNode, referenceNode) {
        if (isDocumentFragment$1(parentNode)) {
            let node = parentNode;
            while (node && isDocumentFragment$1(node)) {
                const fragment = parseFragment(node);
                node = fragment.parent;
            }
            parentNode = node !== null && node !== void 0 ? node : parentNode;
        }
        if (isDocumentFragment$1(newNode)) {
            newNode = parseFragment(newNode, parentNode);
        }
        if (referenceNode && isDocumentFragment$1(referenceNode)) {
            referenceNode = parseFragment(referenceNode).firstChildNode;
        }
        parentNode.insertBefore(newNode, referenceNode);
    }
    function removeChild(node, child) {
        node.removeChild(child);
    }
    function appendChild(node, child) {
        if (isDocumentFragment$1(child)) {
            child = parseFragment(child, node);
        }
        node.appendChild(child);
    }
    function parentNode(node) {
        if (isDocumentFragment$1(node)) {
            while (node && isDocumentFragment$1(node)) {
                const fragment = parseFragment(node);
                node = fragment.parent;
            }
            return node !== null && node !== void 0 ? node : null;
        }
        return node.parentNode;
    }
    function nextSibling(node) {
        var _a;
        if (isDocumentFragment$1(node)) {
            const fragment = parseFragment(node);
            const parent = parentNode(fragment);
            if (parent && fragment.lastChildNode) {
                const children = Array.from(parent.childNodes);
                const index = children.indexOf(fragment.lastChildNode);
                return (_a = children[index + 1]) !== null && _a !== void 0 ? _a : null;
            }
            return null;
        }
        return node.nextSibling;
    }
    function tagName(elm) {
        return elm.tagName;
    }
    function setTextContent(node, text) {
        node.textContent = text;
    }
    function getTextContent(node) {
        return node.textContent;
    }
    function isElement$1(node) {
        return node.nodeType === 1;
    }
    function isText(node) {
        return node.nodeType === 3;
    }
    function isComment(node) {
        return node.nodeType === 8;
    }
    function isDocumentFragment$1(node) {
        return node.nodeType === 11;
    }
    function parseFragment(fragmentNode, parentNode) {
        var _a, _b, _c;
        const fragment = fragmentNode;
        (_a = fragment.parent) !== null && _a !== void 0 ? _a : (fragment.parent = parentNode !== null && parentNode !== void 0 ? parentNode : null);
        (_b = fragment.firstChildNode) !== null && _b !== void 0 ? _b : (fragment.firstChildNode = fragmentNode.firstChild);
        (_c = fragment.lastChildNode) !== null && _c !== void 0 ? _c : (fragment.lastChildNode = fragmentNode.lastChild);
        return fragment;
    }
    const htmlDomApi = {
        createElement,
        createElementNS,
        createTextNode,
        createDocumentFragment,
        createComment,
        insertBefore,
        removeChild,
        appendChild,
        parentNode,
        nextSibling,
        tagName,
        setTextContent,
        getTextContent,
        isElement: isElement$1,
        isText,
        isComment,
        isDocumentFragment: isDocumentFragment$1
    };

    function vnode(sel, data, children, text, elm) {
        const key = data === undefined ? undefined : data.key;
        return { sel, data, children, text, elm, key };
    }

    const array = Array.isArray;
    function primitive(s) {
        return (typeof s === "string" ||
            typeof s === "number" ||
            s instanceof String ||
            s instanceof Number);
    }

    const emptyNode = vnode("", {}, [], undefined, undefined);
    function sameVnode(vnode1, vnode2) {
        var _a, _b;
        const isSameKey = vnode1.key === vnode2.key;
        const isSameIs = ((_a = vnode1.data) === null || _a === void 0 ? void 0 : _a.is) === ((_b = vnode2.data) === null || _b === void 0 ? void 0 : _b.is);
        const isSameSel = vnode1.sel === vnode2.sel;
        const isSameTextOrFragment = !vnode1.sel && vnode1.sel === vnode2.sel
            ? typeof vnode1.text === typeof vnode2.text
            : true;
        return isSameSel && isSameKey && isSameIs && isSameTextOrFragment;
    }
    /**
     * @todo Remove this function when the document fragment is considered stable.
     */
    function documentFragmentIsNotSupported() {
        throw new Error("The document fragment is not supported on this platform.");
    }
    function isElement(api, vnode) {
        return api.isElement(vnode);
    }
    function isDocumentFragment(api, vnode) {
        return api.isDocumentFragment(vnode);
    }
    function createKeyToOldIdx(children, beginIdx, endIdx) {
        var _a;
        const map = {};
        for (let i = beginIdx; i <= endIdx; ++i) {
            const key = (_a = children[i]) === null || _a === void 0 ? void 0 : _a.key;
            if (key !== undefined) {
                map[key] = i;
            }
        }
        return map;
    }
    const hooks = [
        "create",
        "update",
        "remove",
        "destroy",
        "pre",
        "post"
    ];
    function init(modules, domApi, options) {
        const cbs = {
            create: [],
            update: [],
            remove: [],
            destroy: [],
            pre: [],
            post: []
        };
        const api = htmlDomApi;
        for (const hook of hooks) {
            for (const module of modules) {
                const currentHook = module[hook];
                if (currentHook !== undefined) {
                    cbs[hook].push(currentHook);
                }
            }
        }
        function emptyNodeAt(elm) {
            const id = elm.id ? "#" + elm.id : "";
            // elm.className doesn't return a string when elm is an SVG element inside a shadowRoot.
            // https://stackoverflow.com/questions/29454340/detecting-classname-of-svganimatedstring
            const classes = elm.getAttribute("class");
            const c = classes ? "." + classes.split(" ").join(".") : "";
            return vnode(api.tagName(elm).toLowerCase() + id + c, {}, [], undefined, elm);
        }
        function emptyDocumentFragmentAt(frag) {
            return vnode(undefined, {}, [], undefined, frag);
        }
        function createRmCb(childElm, listeners) {
            return function rmCb() {
                if (--listeners === 0) {
                    const parent = api.parentNode(childElm);
                    if (parent !== null) {
                        api.removeChild(parent, childElm);
                    }
                }
            };
        }
        function createElm(vnode, insertedVnodeQueue) {
            var _a, _b, _c, _d, _e;
            let i;
            const data = vnode.data;
            const hook = data === null || data === void 0 ? void 0 : data.hook;
            (_a = hook === null || hook === void 0 ? void 0 : hook.init) === null || _a === void 0 ? void 0 : _a.call(hook, vnode);
            const children = vnode.children;
            const sel = vnode.sel;
            if (sel === "!") {
                (_b = vnode.text) !== null && _b !== void 0 ? _b : (vnode.text = "");
                vnode.elm = api.createComment(vnode.text);
            }
            else if (sel === "") {
                // textNode has no selector
                vnode.elm = api.createTextNode(vnode.text);
            }
            else if (sel !== undefined) {
                // Parse selector
                const hashIdx = sel.indexOf("#");
                const dotIdx = sel.indexOf(".", hashIdx);
                const hash = hashIdx > 0 ? hashIdx : sel.length;
                const dot = dotIdx > 0 ? dotIdx : sel.length;
                const tag = hashIdx !== -1 || dotIdx !== -1
                    ? sel.slice(0, Math.min(hash, dot))
                    : sel;
                const ns = data === null || data === void 0 ? void 0 : data.ns;
                const elm = ns === undefined
                    ? api.createElement(tag, data)
                    : api.createElementNS(ns, tag, data);
                vnode.elm = elm;
                if (hash < dot)
                    elm.setAttribute("id", sel.slice(hash + 1, dot));
                if (dotIdx > 0)
                    elm.setAttribute("class", sel.slice(dot + 1).replace(/\./g, " "));
                for (i = 0; i < cbs.create.length; ++i)
                    cbs.create[i](emptyNode, vnode);
                if (primitive(vnode.text) &&
                    (!array(children) || children.length === 0)) {
                    // allow h1 and similar nodes to be created w/ text and empty child list
                    api.appendChild(elm, api.createTextNode(vnode.text));
                }
                if (array(children)) {
                    for (i = 0; i < children.length; ++i) {
                        const ch = children[i];
                        if (ch != null) {
                            api.appendChild(elm, createElm(ch, insertedVnodeQueue));
                        }
                    }
                }
                if (hook !== undefined) {
                    (_c = hook.create) === null || _c === void 0 ? void 0 : _c.call(hook, emptyNode, vnode);
                    if (hook.insert !== undefined) {
                        insertedVnodeQueue.push(vnode);
                    }
                }
            }
            else if (((_d = options === null || options === void 0 ? void 0 : options.experimental) === null || _d === void 0 ? void 0 : _d.fragments) && vnode.children) {
                vnode.elm = ((_e = api.createDocumentFragment) !== null && _e !== void 0 ? _e : documentFragmentIsNotSupported)();
                for (i = 0; i < cbs.create.length; ++i)
                    cbs.create[i](emptyNode, vnode);
                for (i = 0; i < vnode.children.length; ++i) {
                    const ch = vnode.children[i];
                    if (ch != null) {
                        api.appendChild(vnode.elm, createElm(ch, insertedVnodeQueue));
                    }
                }
            }
            else {
                vnode.elm = api.createTextNode(vnode.text);
            }
            return vnode.elm;
        }
        function addVnodes(parentElm, before, vnodes, startIdx, endIdx, insertedVnodeQueue) {
            for (; startIdx <= endIdx; ++startIdx) {
                const ch = vnodes[startIdx];
                if (ch != null) {
                    api.insertBefore(parentElm, createElm(ch, insertedVnodeQueue), before);
                }
            }
        }
        function invokeDestroyHook(vnode) {
            var _a, _b;
            const data = vnode.data;
            if (data !== undefined) {
                (_b = (_a = data === null || data === void 0 ? void 0 : data.hook) === null || _a === void 0 ? void 0 : _a.destroy) === null || _b === void 0 ? void 0 : _b.call(_a, vnode);
                for (let i = 0; i < cbs.destroy.length; ++i)
                    cbs.destroy[i](vnode);
                if (vnode.children !== undefined) {
                    for (let j = 0; j < vnode.children.length; ++j) {
                        const child = vnode.children[j];
                        if (child != null && typeof child !== "string") {
                            invokeDestroyHook(child);
                        }
                    }
                }
            }
        }
        function removeVnodes(parentElm, vnodes, startIdx, endIdx) {
            var _a, _b;
            for (; startIdx <= endIdx; ++startIdx) {
                let listeners;
                const ch = vnodes[startIdx];
                if (ch != null) {
                    if (ch.sel !== undefined) {
                        invokeDestroyHook(ch);
                        listeners = cbs.remove.length + 1;
                        const rm = createRmCb(ch.elm, listeners);
                        for (let i = 0; i < cbs.remove.length; ++i)
                            cbs.remove[i](ch, rm);
                        const removeHook = (_b = (_a = ch === null || ch === void 0 ? void 0 : ch.data) === null || _a === void 0 ? void 0 : _a.hook) === null || _b === void 0 ? void 0 : _b.remove;
                        if (removeHook !== undefined) {
                            removeHook(ch, rm);
                        }
                        else {
                            rm();
                        }
                    }
                    else if (ch.children) {
                        // Fragment node
                        invokeDestroyHook(ch);
                        removeVnodes(parentElm, ch.children, 0, ch.children.length - 1);
                    }
                    else {
                        // Text node
                        api.removeChild(parentElm, ch.elm);
                    }
                }
            }
        }
        function updateChildren(parentElm, oldCh, newCh, insertedVnodeQueue) {
            let oldStartIdx = 0;
            let newStartIdx = 0;
            let oldEndIdx = oldCh.length - 1;
            let oldStartVnode = oldCh[0];
            let oldEndVnode = oldCh[oldEndIdx];
            let newEndIdx = newCh.length - 1;
            let newStartVnode = newCh[0];
            let newEndVnode = newCh[newEndIdx];
            let oldKeyToIdx;
            let idxInOld;
            let elmToMove;
            let before;
            while (oldStartIdx <= oldEndIdx && newStartIdx <= newEndIdx) {
                if (oldStartVnode == null) {
                    oldStartVnode = oldCh[++oldStartIdx]; // Vnode might have been moved left
                }
                else if (oldEndVnode == null) {
                    oldEndVnode = oldCh[--oldEndIdx];
                }
                else if (newStartVnode == null) {
                    newStartVnode = newCh[++newStartIdx];
                }
                else if (newEndVnode == null) {
                    newEndVnode = newCh[--newEndIdx];
                }
                else if (sameVnode(oldStartVnode, newStartVnode)) {
                    patchVnode(oldStartVnode, newStartVnode, insertedVnodeQueue);
                    oldStartVnode = oldCh[++oldStartIdx];
                    newStartVnode = newCh[++newStartIdx];
                }
                else if (sameVnode(oldEndVnode, newEndVnode)) {
                    patchVnode(oldEndVnode, newEndVnode, insertedVnodeQueue);
                    oldEndVnode = oldCh[--oldEndIdx];
                    newEndVnode = newCh[--newEndIdx];
                }
                else if (sameVnode(oldStartVnode, newEndVnode)) {
                    // Vnode moved right
                    patchVnode(oldStartVnode, newEndVnode, insertedVnodeQueue);
                    api.insertBefore(parentElm, oldStartVnode.elm, api.nextSibling(oldEndVnode.elm));
                    oldStartVnode = oldCh[++oldStartIdx];
                    newEndVnode = newCh[--newEndIdx];
                }
                else if (sameVnode(oldEndVnode, newStartVnode)) {
                    // Vnode moved left
                    patchVnode(oldEndVnode, newStartVnode, insertedVnodeQueue);
                    api.insertBefore(parentElm, oldEndVnode.elm, oldStartVnode.elm);
                    oldEndVnode = oldCh[--oldEndIdx];
                    newStartVnode = newCh[++newStartIdx];
                }
                else {
                    if (oldKeyToIdx === undefined) {
                        oldKeyToIdx = createKeyToOldIdx(oldCh, oldStartIdx, oldEndIdx);
                    }
                    idxInOld = oldKeyToIdx[newStartVnode.key];
                    if (idxInOld === undefined) {
                        // `newStartVnode` is new, create and insert it in beginning
                        api.insertBefore(parentElm, createElm(newStartVnode, insertedVnodeQueue), oldStartVnode.elm);
                        newStartVnode = newCh[++newStartIdx];
                    }
                    else if (oldKeyToIdx[newEndVnode.key] === undefined) {
                        // `newEndVnode` is new, create and insert it in the end
                        api.insertBefore(parentElm, createElm(newEndVnode, insertedVnodeQueue), api.nextSibling(oldEndVnode.elm));
                        newEndVnode = newCh[--newEndIdx];
                    }
                    else {
                        // Neither of the new endpoints are new vnodes, so we make progress by
                        // moving `newStartVnode` into position
                        elmToMove = oldCh[idxInOld];
                        if (elmToMove.sel !== newStartVnode.sel) {
                            api.insertBefore(parentElm, createElm(newStartVnode, insertedVnodeQueue), oldStartVnode.elm);
                        }
                        else {
                            patchVnode(elmToMove, newStartVnode, insertedVnodeQueue);
                            oldCh[idxInOld] = undefined;
                            api.insertBefore(parentElm, elmToMove.elm, oldStartVnode.elm);
                        }
                        newStartVnode = newCh[++newStartIdx];
                    }
                }
            }
            if (newStartIdx <= newEndIdx) {
                before = newCh[newEndIdx + 1] == null ? null : newCh[newEndIdx + 1].elm;
                addVnodes(parentElm, before, newCh, newStartIdx, newEndIdx, insertedVnodeQueue);
            }
            if (oldStartIdx <= oldEndIdx) {
                removeVnodes(parentElm, oldCh, oldStartIdx, oldEndIdx);
            }
        }
        function patchVnode(oldVnode, vnode, insertedVnodeQueue) {
            var _a, _b, _c, _d, _e, _f, _g, _h;
            const hook = (_a = vnode.data) === null || _a === void 0 ? void 0 : _a.hook;
            (_b = hook === null || hook === void 0 ? void 0 : hook.prepatch) === null || _b === void 0 ? void 0 : _b.call(hook, oldVnode, vnode);
            const elm = (vnode.elm = oldVnode.elm);
            if (oldVnode === vnode)
                return;
            if (vnode.data !== undefined ||
                (vnode.text !== undefined && vnode.text !== oldVnode.text)) {
                (_c = vnode.data) !== null && _c !== void 0 ? _c : (vnode.data = {});
                (_d = oldVnode.data) !== null && _d !== void 0 ? _d : (oldVnode.data = {});
                for (let i = 0; i < cbs.update.length; ++i)
                    cbs.update[i](oldVnode, vnode);
                (_g = (_f = (_e = vnode.data) === null || _e === void 0 ? void 0 : _e.hook) === null || _f === void 0 ? void 0 : _f.update) === null || _g === void 0 ? void 0 : _g.call(_f, oldVnode, vnode);
            }
            const oldCh = oldVnode.children;
            const ch = vnode.children;
            if (vnode.text === undefined) {
                if (oldCh !== undefined && ch !== undefined) {
                    if (oldCh !== ch)
                        updateChildren(elm, oldCh, ch, insertedVnodeQueue);
                }
                else if (ch !== undefined) {
                    if (oldVnode.text !== undefined)
                        api.setTextContent(elm, "");
                    addVnodes(elm, null, ch, 0, ch.length - 1, insertedVnodeQueue);
                }
                else if (oldCh !== undefined) {
                    removeVnodes(elm, oldCh, 0, oldCh.length - 1);
                }
                else if (oldVnode.text !== undefined) {
                    api.setTextContent(elm, "");
                }
            }
            else if (oldVnode.text !== vnode.text) {
                if (oldCh !== undefined) {
                    removeVnodes(elm, oldCh, 0, oldCh.length - 1);
                }
                api.setTextContent(elm, vnode.text);
            }
            (_h = hook === null || hook === void 0 ? void 0 : hook.postpatch) === null || _h === void 0 ? void 0 : _h.call(hook, oldVnode, vnode);
        }
        return function patch(oldVnode, vnode) {
            let i, elm, parent;
            const insertedVnodeQueue = [];
            for (i = 0; i < cbs.pre.length; ++i)
                cbs.pre[i]();
            if (isElement(api, oldVnode)) {
                oldVnode = emptyNodeAt(oldVnode);
            }
            else if (isDocumentFragment(api, oldVnode)) {
                oldVnode = emptyDocumentFragmentAt(oldVnode);
            }
            if (sameVnode(oldVnode, vnode)) {
                patchVnode(oldVnode, vnode, insertedVnodeQueue);
            }
            else {
                elm = oldVnode.elm;
                parent = api.parentNode(elm);
                createElm(vnode, insertedVnodeQueue);
                if (parent !== null) {
                    api.insertBefore(parent, vnode.elm, api.nextSibling(elm));
                    removeVnodes(parent, [oldVnode], 0, 0);
                }
            }
            for (i = 0; i < insertedVnodeQueue.length; ++i) {
                insertedVnodeQueue[i].data.hook.insert(insertedVnodeQueue[i]);
            }
            for (i = 0; i < cbs.post.length; ++i)
                cbs.post[i]();
            return vnode;
        };
    }

    function addNS(data, children, sel) {
        data.ns = "http://www.w3.org/2000/svg";
        if (sel !== "foreignObject" && children !== undefined) {
            for (let i = 0; i < children.length; ++i) {
                const child = children[i];
                if (typeof child === "string")
                    continue;
                const childData = child.data;
                if (childData !== undefined) {
                    addNS(childData, child.children, child.sel);
                }
            }
        }
    }
    function h(sel, b, c) {
        let data = {};
        let children;
        let text;
        let i;
        if (c !== undefined) {
            if (b !== null) {
                data = b;
            }
            if (array(c)) {
                children = c;
            }
            else if (primitive(c)) {
                text = c.toString();
            }
            else if (c && c.sel) {
                children = [c];
            }
        }
        else if (b !== undefined && b !== null) {
            if (array(b)) {
                children = b;
            }
            else if (primitive(b)) {
                text = b.toString();
            }
            else if (b && b.sel) {
                children = [b];
            }
            else {
                data = b;
            }
        }
        if (children !== undefined) {
            for (i = 0; i < children.length; ++i) {
                if (primitive(children[i]))
                    children[i] = vnode(undefined, undefined, undefined, children[i], undefined);
            }
        }
        if (sel.startsWith("svg") &&
            (sel.length === 3 || sel[3] === "." || sel[3] === "#")) {
            addNS(data, children, sel);
        }
        return vnode(sel, data, children, text, undefined);
    }
    /**
     * @experimental
     */
    function fragment(children) {
        let c;
        let text;
        if (array(children)) {
            c = children;
        }
        else if (primitive(c)) {
            text = children;
        }
        else if (c && c.sel) {
            c = [children];
        }
        if (c !== undefined) {
            for (let i = 0; i < c.length; ++i) {
                if (primitive(c[i]))
                    c[i] = vnode(undefined, undefined, undefined, c[i], undefined);
            }
        }
        return vnode(undefined, {}, c, text, undefined);
    }

    /**
     * Transforms the given attribute name into a valid dataset property key
     * according to https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/dataset#name_conversion
     *
     * @param attributeName data- attribute name, must start with data-
     */
    function datasetKey(attributeName) {
        return attributeName
            .slice(5)
            .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    }
    function toVNode(node, domApi) {
        var _a;
        const api = domApi !== undefined ? domApi : htmlDomApi;
        let text;
        if (api.isElement(node)) {
            const id = node.id ? "#" + node.id : "";
            const cn = (_a = node.getAttribute("class")) === null || _a === void 0 ? void 0 : _a.match(/[^\t\r\n\f ]+/g);
            const c = cn ? "." + cn.join(".") : "";
            const sel = api.tagName(node).toLowerCase() + id + c;
            const attrs = {};
            const dataset = {};
            const data = {};
            const children = [];
            let name;
            let i, n;
            const elmAttrs = node.attributes;
            const elmChildren = node.childNodes;
            for (i = 0, n = elmAttrs.length; i < n; i++) {
                name = elmAttrs[i].nodeName;
                if (name.startsWith("data-")) {
                    dataset[datasetKey(name)] = elmAttrs[i].nodeValue || "";
                }
                else if (name !== "id" && name !== "class") {
                    attrs[name] = elmAttrs[i].nodeValue;
                }
            }
            for (i = 0, n = elmChildren.length; i < n; i++) {
                children.push(toVNode(elmChildren[i], domApi));
            }
            if (Object.keys(attrs).length > 0)
                data.attrs = attrs;
            if (Object.keys(dataset).length > 0)
                data.dataset = dataset;
            if (sel.startsWith("svg") &&
                (sel.length === 3 || sel[3] === "." || sel[3] === "#")) {
                addNS(data, children, sel);
            }
            return vnode(sel, data, children, undefined, node);
        }
        else if (api.isText(node)) {
            text = api.getTextContent(node);
            return vnode(undefined, undefined, undefined, text, node);
        }
        else if (api.isComment(node)) {
            text = api.getTextContent(node);
            return vnode("!", {}, [], text, node);
        }
        else {
            return vnode("", {}, [], undefined, node);
        }
    }

    const xlinkNS = "http://www.w3.org/1999/xlink";
    const xmlnsNS = "http://www.w3.org/2000/xmlns/";
    const xmlNS = "http://www.w3.org/XML/1998/namespace";
    const colonChar = 58;
    const xChar = 120;
    const mChar = 109;
    function updateAttrs(oldVnode, vnode) {
        let key;
        const elm = vnode.elm;
        let oldAttrs = oldVnode.data.attrs;
        let attrs = vnode.data.attrs;
        if (!oldAttrs && !attrs)
            return;
        if (oldAttrs === attrs)
            return;
        oldAttrs = oldAttrs || {};
        attrs = attrs || {};
        // update modified attributes, add new attributes
        for (key in attrs) {
            const cur = attrs[key];
            const old = oldAttrs[key];
            if (old !== cur) {
                if (cur === true) {
                    elm.setAttribute(key, "");
                }
                else if (cur === false) {
                    elm.removeAttribute(key);
                }
                else {
                    if (key.charCodeAt(0) !== xChar) {
                        elm.setAttribute(key, cur);
                    }
                    else if (key.charCodeAt(3) === colonChar) {
                        // Assume xml namespace
                        elm.setAttributeNS(xmlNS, key, cur);
                    }
                    else if (key.charCodeAt(5) === colonChar) {
                        // Assume 'xmlns' or 'xlink' namespace
                        if (key.charCodeAt(1) === mChar) {
                            elm.setAttributeNS(xmlnsNS, key, cur);
                        }
                        else {
                            elm.setAttributeNS(xlinkNS, key, cur);
                        }
                    }
                    else {
                        elm.setAttribute(key, cur);
                    }
                }
            }
        }
        // remove removed attributes
        // use `in` operator since the previous `for` iteration uses it (.i.e. add even attributes with undefined value)
        // the other option is to remove all attributes with value == undefined
        for (key in oldAttrs) {
            if (!(key in attrs)) {
                elm.removeAttribute(key);
            }
        }
    }
    const attributesModule = {
        create: updateAttrs,
        update: updateAttrs
    };

    function updateClass(oldVnode, vnode) {
        let cur;
        let name;
        const elm = vnode.elm;
        let oldClass = oldVnode.data.class;
        let klass = vnode.data.class;
        if (!oldClass && !klass)
            return;
        if (oldClass === klass)
            return;
        oldClass = oldClass || {};
        klass = klass || {};
        for (name in oldClass) {
            if (oldClass[name] && !Object.prototype.hasOwnProperty.call(klass, name)) {
                // was `true` and now not provided
                elm.classList.remove(name);
            }
        }
        for (name in klass) {
            cur = klass[name];
            if (cur !== oldClass[name]) {
                elm.classList[cur ? "add" : "remove"](name);
            }
        }
    }
    const classModule = { create: updateClass, update: updateClass };

    const CAPS_REGEX = /[A-Z]/g;
    function updateDataset(oldVnode, vnode) {
        const elm = vnode.elm;
        let oldDataset = oldVnode.data.dataset;
        let dataset = vnode.data.dataset;
        let key;
        if (!oldDataset && !dataset)
            return;
        if (oldDataset === dataset)
            return;
        oldDataset = oldDataset || {};
        dataset = dataset || {};
        const d = elm.dataset;
        for (key in oldDataset) {
            if (!(key in dataset)) {
                if (d) {
                    if (key in d) {
                        delete d[key];
                    }
                }
                else {
                    elm.removeAttribute("data-" + key.replace(CAPS_REGEX, "-$&").toLowerCase());
                }
            }
        }
        for (key in dataset) {
            if (oldDataset[key] !== dataset[key]) {
                if (d) {
                    d[key] = dataset[key];
                }
                else {
                    elm.setAttribute("data-" + key.replace(CAPS_REGEX, "-$&").toLowerCase(), dataset[key]);
                }
            }
        }
    }
    const datasetModule = {
        create: updateDataset,
        update: updateDataset
    };

    function invokeHandler(handler, vnode, event) {
        if (typeof handler === "function") {
            // call function handler
            handler.call(vnode, event, vnode);
        }
        else if (typeof handler === "object") {
            // call multiple handlers
            for (let i = 0; i < handler.length; i++) {
                invokeHandler(handler[i], vnode, event);
            }
        }
    }
    function handleEvent(event, vnode) {
        const name = event.type;
        const on = vnode.data.on;
        // call event handler(s) if exists
        if (on && on[name]) {
            invokeHandler(on[name], vnode, event);
        }
    }
    function createListener() {
        return function handler(event) {
            handleEvent(event, handler.vnode);
        };
    }
    function updateEventListeners(oldVnode, vnode) {
        const oldOn = oldVnode.data.on;
        const oldListener = oldVnode.listener;
        const oldElm = oldVnode.elm;
        const on = vnode && vnode.data.on;
        const elm = (vnode && vnode.elm);
        let name;
        // optimization for reused immutable handlers
        if (oldOn === on) {
            return;
        }
        // remove existing listeners which no longer used
        if (oldOn && oldListener) {
            // if element changed or deleted we remove all existing listeners unconditionally
            if (!on) {
                for (name in oldOn) {
                    // remove listener if element was changed or existing listeners removed
                    oldElm.removeEventListener(name, oldListener, false);
                }
            }
            else {
                for (name in oldOn) {
                    // remove listener if existing listener removed
                    if (!on[name]) {
                        oldElm.removeEventListener(name, oldListener, false);
                    }
                }
            }
        }
        // add new listeners which has not already attached
        if (on) {
            // reuse existing listener or create new
            const listener = (vnode.listener =
                oldVnode.listener || createListener());
            // update vnode for listener
            listener.vnode = vnode;
            // if element changed or added we add all needed listeners unconditionally
            if (!oldOn) {
                for (name in on) {
                    // add listener if element was changed or new listeners added
                    elm.addEventListener(name, listener, false);
                }
            }
            else {
                for (name in on) {
                    // add listener if new listener added
                    if (!oldOn[name]) {
                        elm.addEventListener(name, listener, false);
                    }
                }
            }
        }
    }
    const eventListenersModule = {
        create: updateEventListeners,
        update: updateEventListeners,
        destroy: updateEventListeners
    };

    function updateProps(oldVnode, vnode) {
        let key;
        let cur;
        let old;
        const elm = vnode.elm;
        let oldProps = oldVnode.data.props;
        let props = vnode.data.props;
        if (!oldProps && !props)
            return;
        if (oldProps === props)
            return;
        oldProps = oldProps || {};
        props = props || {};
        for (key in props) {
            cur = props[key];
            old = oldProps[key];
            if (old !== cur && (key !== "value" || elm[key] !== cur)) {
                elm[key] = cur;
            }
        }
    }
    const propsModule = { create: updateProps, update: updateProps };

    // Binding `requestAnimationFrame` like this fixes a bug in IE/Edge. See #360 and #409.
    const raf = typeof (window === null || window === void 0 ? void 0 : window.requestAnimationFrame) === "function"
        ? window.requestAnimationFrame.bind(window)
        : setTimeout;
    const nextFrame = (fn) => {
        raf(() => {
            raf(fn);
        });
    };
    let reflowForced = false;
    function setNextFrame(obj, prop, val) {
        nextFrame(() => {
            obj[prop] = val;
        });
    }
    function updateStyle(oldVnode, vnode) {
        let cur;
        let name;
        const elm = vnode.elm;
        let oldStyle = oldVnode.data.style;
        let style = vnode.data.style;
        if (!oldStyle && !style)
            return;
        if (oldStyle === style)
            return;
        oldStyle = oldStyle || {};
        style = style || {};
        const oldHasDel = "delayed" in oldStyle;
        for (name in oldStyle) {
            if (!(name in style)) {
                if (name[0] === "-" && name[1] === "-") {
                    elm.style.removeProperty(name);
                }
                else {
                    elm.style[name] = "";
                }
            }
        }
        for (name in style) {
            cur = style[name];
            if (name === "delayed" && style.delayed) {
                for (const name2 in style.delayed) {
                    cur = style.delayed[name2];
                    if (!oldHasDel || cur !== oldStyle.delayed[name2]) {
                        setNextFrame(elm.style, name2, cur);
                    }
                }
            }
            else if (name !== "remove" && cur !== oldStyle[name]) {
                if (name[0] === "-" && name[1] === "-") {
                    elm.style.setProperty(name, cur);
                }
                else {
                    elm.style[name] = cur;
                }
            }
        }
    }
    function applyDestroyStyle(vnode) {
        let style;
        let name;
        const elm = vnode.elm;
        const s = vnode.data.style;
        if (!s || !(style = s.destroy))
            return;
        for (name in style) {
            elm.style[name] = style[name];
        }
    }
    function applyRemoveStyle(vnode, rm) {
        const s = vnode.data.style;
        if (!s || !s.remove) {
            rm();
            return;
        }
        if (!reflowForced) {
            // eslint-disable-next-line @typescript-eslint/no-unused-expressions
            vnode.elm.offsetLeft;
            reflowForced = true;
        }
        let name;
        const elm = vnode.elm;
        let i = 0;
        const style = s.remove;
        let amount = 0;
        const applied = [];
        for (name in style) {
            applied.push(name);
            elm.style[name] = style[name];
        }
        const compStyle = getComputedStyle(elm);
        const props = compStyle["transition-property"].split(", ");
        for (; i < props.length; ++i) {
            if (applied.indexOf(props[i]) !== -1)
                amount++;
        }
        elm.addEventListener("transitionend", (ev) => {
            if (ev.target === elm)
                --amount;
            if (amount === 0)
                rm();
        });
    }
    function forceReflow() {
        reflowForced = false;
    }
    const styleModule = {
        pre: forceReflow,
        create: updateStyle,
        update: updateStyle,
        destroy: applyDestroyStyle,
        remove: applyRemoveStyle
    };

    const patch = init(
        [datasetModule, classModule, attributesModule, styleModule, propsModule, eventListenersModule],
        undefined,
        {experimental: {fragments: true}}
    );

    // noinspection JSUnusedGlobalSymbols


    /**
     * View options passed to a view on creation.
     *
     * @typedef {Object.<string, *>} ViewOptions
     *
     * @property {string} [selector] A DOM element selector relative to a parent view.
     * @property {string} [fullSelector] A full DOM element selector.
     * @property {string[]} [optionsToPass] Options to be automatically passed to child views
     *   of the created view.
     * @property {(function: Object)|Object} [data] Data that will be passed to a template or a function
     *   that returns data.
     * @property {string} [template] A template name.
     * @property {string} [templateContent] Template content.
     * @property {Object} [layoutDefs] Internal layout defs.
     * @property {Object} [layoutData] Internal layout data.
     * @property {boolean} [notToRender] Not to render on ready.
     * @property {Object.<string, ViewNestedViewItem>} [views] Child view definitions.
     * @property {string} [name] A view name.
     * @property {BullModel} [model] A model.
     * @property {BullCollection} [collection] A collection.
     * @property {ViewDomEvents} [events] DOM events. @internal
     * @property {boolean} [setViewBeforeCallback] A child view will be set to a parent before a promise is resolved.
     */

    /**
     * @typedef {Object} Bull
     */

    /**
     * A model.
     *
     * @typedef {Object} BullModel
     * @type Object
     * @mixes import('./bull.events').default
     */

    /**
     * A collection.
     *
     * @typedef {Object} BullCollection
     * @type Object
     * @mixes Bull.Events
     */

    /**
     * Nested view definitions.
     *
     * @typedef {Object} ViewNestedViewItem
     *
     * @property {string} view A view name/path.
     * @property {string} [selector] A DOM element selector relative to a parent view.
     * @property {string} [fullSelector] A full DOM element selector.
     * @property {string} [el] Deprecated. Use `fullSelector`. A full DOM element selector.
     */

    /**
     * @typedef {import('./module-util.ts').VNode} VNode
     */

    /**
     * @typedef {'after:render'|'remove'} ViewEvents
     */

    /**
     * A get-HTML callback.
     *
     * @callback ViewGetPreparedElementCallback
     *
     * @param {HTMLTemplateElement|VNode} element An element.
     */

    /**
     * A DOM event callback.
     *
     * @callback ViewDomEventCallback
     *
     * @param {Record<string, any> & {originalEvent: Event, currentTarget: Element}} e An event.
     */

    /**
     * A DOM event handler callback.
     *
     * @template K
     * @template {HTMLElement} T
     * @callback ViewDomEventHandlerCallback
     * @param {HTMLElementEventMap[K]} event An event.
     * @param {T} A target element.
     */

    /**
     * @callback EventsCallback
     *
     * @param {...*} parameters
     */

    /**
     * @mixin Bull.Events
     */

    /**
     * Trigger an event.
     *
     * @function trigger
     * @memberof Bull.Events
     * @param {string} event An event.
     * @param {...*} parameters Arguments.
     */

    /**
     * Subscribe to an event.
     *
     * @function on
     * @memberof Bull.Events
     * @param {string} event An event.
     * @param {EventsCallback} callback A callback.
     */

    /**
     * Subscribe to an event. Fired once.
     *
     * @function once
     * @memberof Bull.Events
     * @param {string} event An event.
     * @param {EventsCallback} callback A callback.
     */

    /**
     * Unsubscribe from an event or all events.
     *
     * @function off
     * @memberof Bull.Events
     * @param {string} [event] From a specific event.
     * @param {EventsCallback} [callback] From a specific callback.
     */

    /**
     * Subscribe to an event of other object. Will be automatically unsubscribed on view removal.
     *
     * @function listenTo
     * @memberof Bull.Events
     * @param {Object} other What to listen.
     * @param {string} event An event.
     * @param {EventsCallback} callback A callback.
     */

    /**
     * Subscribe to an event of other object. Fired once. Will be automatically unsubscribed on view removal.
     *
     * @function listenToOnce
     * @memberof Bull.Events
     * @param {Object} other What to listen.
     * @param {string} event An event.
     * @param {EventsCallback} callback A callback.
     */

    /**
     * Stop listening to other object. No arguments will remove all listeners.
     *
     * @function stopListening
     * @memberof Bull.Events
     * @param {Object} [other] To remove listeners to a specific object.
     * @param {string} [event] To remove listeners to a specific event.
     * @param {EventsCallback} [callback] To remove listeners to a specific callback.
     */

    /**
     * DOM event listeners.
     *
     * @typedef {Object.<string, ViewDomEventCallback>} ViewDomEvents
     */

    /**
     * @typedef {Object} ViewNestedViewItemDefs
     * @property {string} name A name.
     * @property {string|View|boolean} [view] A view.
     * @property {string} [template] A template.
     * @property {boolean} [notToRender] Not to render.
     * @property {string} [selector] A relative selector.
     * @property {string} [fullSelector] A full selector.
     * @property {Object.<string, *>} [options] Options.
     */

    /**
     * @typedef {Object} ReRenderOptions
     * @property {boolean} [force] To render if was not re-render.
     * @property {boolean} [buffer] Prevents multiple re-renders when called multiple times.
     * @property {string[]} [keep] Views not to be re-rendered. View keys.
     * @since 1.2.15
     */

    /**
     * Stores indications to elements with already delegated events.
     *
     * @type {WeakMap<HTMLElement, true>}
     */
    const elementDelegatedMap = new WeakMap();

    /**
     *
     * @type {WeakMap<View, Promise<View>>}
     */
    const reRenderViewMap = new WeakMap();


    /**
     * A view.
     *
     * @alias Bull.View
     *
     * @template {BullModel|undefined} TModel A model
     * @template {Object|undefined} TCollection A collection.
     */
    class View {

        /**
         * @param {Object.<string, *>} [options]
         */
        constructor(options = {}) {
            this.cid = _.uniqueId('view');

            if ('model' in options) {
                /**
                 * @type {TModel}
                 */
                this.model = options.model;
            }

            if ('collection' in options) {
                /**
                 * @type {TCollection}
                 */
                this.collection = options.collection;
            }

            this.$el = $();
            this.options = options;

            const fullSelector = options.fullSelector || options.el;

            if (fullSelector) {
                this.setSelector(fullSelector);
            }
        }

        /**
         * An ID, unique among all views.
         * @type {string}
         * @public
         * @readonly
         */
        cid

        /**
         * @type {string}
         * @private
         */
        _elementSelector

        /**
         * Standalone components do not require a DOM container defined by the parent view.
         * Should have one root DOM element.
         *
         * An experimental feature.
         *
         * @readonly
         * @type {boolean}
         * @experimental
         */
        isStandaloneComponent = false

        /**
         * Use virtual dom.
         *
         * @readonly
         * @type {boolean}
         * @experimental
         */
        useVirtualDom = false

        /**
         * A DOM element.
         *
         * @type {HTMLElement}
         */
        element

        /**
         * A template name/path. Prefer `templateContent` instead.
         *
         * @type {string|null}
         * @protected
         */
        template = null

        /**
         * Template content. Alternative to specifying a template name/path.
         *
         * @type {string|null}
         * @protected
         */
        templateContent = null

        /**
         * DOM event listeners. Recommended to use the `addHandler` method instead.
         *
         * @type {ViewDomEvents}
         * @protected
         * @internal
         */
        events = null

        /**
         * Not to render a view automatically when a view tree is built (ready).
         * Afterward, it can be rendered manually.
         *
         * @type {boolean}
         * @protected
         */
        notToRender = false

        /**
         * @type {VNode|undefined}
         * @private
         */
        _vNode

        /**
         * Layout definitions.
         *
         * @type {Object|null}
         * @protected
         * @internal
         */
        _layoutDefs = null

        /**
         * Layout data.
         *
         * @type {Object|null}
         * @protected
         * @internal
         */
        layoutData = null

        /**
         * Whether the view is ready for rendering (all necessary data is loaded).
         * Do not write.
         *
         * @type {boolean}
         * @protected
         */
        isReady = false

        /**
         * Definitions for nested views that should be automatically created.
         * Format: viewKey => view defs.
         *
         * Example: ```
         * {
         *   body: {
         *     view: 'view/path/body',
         *     selector: '> .body',
         *   }
         * }
         * ```
         *
         * @type {Object.<string, ViewNestedViewItem>|null}
         * @protected
         */
        views = null

        /**
         * A list of options to be automatically passed to child views.
         *
         * @type {string[]|null}
         * @protected
         */
        optionsToPass = null

        /**
         * Nested views.
         *
         * @type {Object.<string, View>}
         * @protected
         * @internal
         */
        nestedViews = null

        /**
         * @private
         * @type {Bull.Factory}
         */
        _factory = null

        /**
         * A helper.
         *
         * @protected
         * @type {object|null}
         * @internal
         */
        _helper = null

        /**
         * @type {string|null}
         * @private
         */
        _template = null
        /**
         * @type {Object.<string, ViewNestedViewItemDefs>|null}
         * @private
         */
        _nestedViewDefs = null
        /**
         * @type {Bull.Templator}
         * @private
         */
        _templator = null
        /** @private */
        _renderer = null
        /**
         * @type {import('./bull.layouter.js').default}
         * @private
         */
        _layouter = null
        /** @private */
        _templateCompiled = null
        /** @private */
        _parentView = null
        /** @private */
        _path = ''
        /** @private */
        _wait = false
        /** @private */
        _waitViewList = null
        /** @private */
        _nestedViewsFromLayoutLoaded = false
        /** @private */
        _readyConditionList = null
        /** @private */
        _isRendered = false
        /** @private */
        _isFullyRendered = false
        /** @private */
        _isBeingRendered = false
        /** @private */
        _isRemoved = false
        /** @private */
        _isRenderCanceled = false
        /** @private */
        _preCompiledTemplates = null

        /**
         * Set a DOM element selector.
         *
         * @param {string} selector A full DOM selector.
         */
        setElement(selector) {
            this.undelegateEvents();
            this._setElement(selector);
            this._delegateEvents();
        }

        /**
         * Removes all view's delegated events. Useful if you want to disable
         * or remove a view from the DOM temporarily.
         */
        undelegateEvents() {
            if (!this.$el) {
                return;
            }

            this.$el.off(`.delegateEvents${this.cid}`);
        }

        /** @private */
        _delegateEvents() {
            if (this.element) {
                elementDelegatedMap.set(this.element, true);
            }

            const events = _.result(this, 'events');

            if (!events) {
                return;
            }

            this.undelegateEvents();

            for (const key in events) {
                let method = events[key];

                if (typeof method !== 'function') {
                    method = this[method];
                }

                if (!method) {
                    continue;
                }

                const match = key.match(delegateEventSplitter);

                this._delegate(match[1], match[2], method.bind(this));
            }
        }

        /** @private */
        _delegate(eventName, selector, listener) {
            this.$el.on(`${eventName}.delegateEvents${this.cid}`, selector, listener);
        }

        /**
         * Add a DOM event handler. To be called in `setup` method.
         *
         * @template {HTMLElement} [T=HTMLElement]
         * @template {keyof HTMLElementEventMap} [K=keyof HTMLElementEventMap]
         * @param {K} type An event type.
         * @param {string} selector A CSS selector.
         * @param {ViewDomEventHandlerCallback<K, T>|string} handler A handler.
         */
        addHandler(type, selector, handler) {
            const key = type + ' ' + selector;

            if (typeof handler === 'function') {
                // noinspection JSUnresolvedReference
                this.events[key] = (e) => handler(e.originalEvent, e.currentTarget);

                return;
            }

            if (typeof this[handler] !== 'function') {
                console.warn(`Could not add event handler. No '${handler}' method.`);

                return;
            }

            // noinspection JSUnresolvedReference
            this.events[key] = (e) => this[handler](e.originalEvent, e.currentTarget);
        }

        /**
         * To be run by the view-factory after instantiating. Should not be overridden.
         * Not called from the constructor to be able to use ES6 classes with property initializers,
         * as overridden properties not available in a constructor.
         *
         * @param {{
         *   factory: import('./bull.factory.js').default,
         *   renderer: import('./bull.renderer').default,
         *   templator: import('./bull.templator.js').default,
         *   layouter: import('./bull.layouter.js').default,
         *   helper?: Object,
         *   onReady?: function(View): void,
         *   preCompiledTemplates?: Object,
         * }} data
         * @internal
         */
        _initialize(data) {
            /**
             * @type {Bull.Factory}
             * @private
             */
            this._factory = data.factory;

            /**
             * @type {Bull.Renderer}
             * @private
             */
            this._renderer = data.renderer;

            /**
             * @type {Bull.Templator}
             * @private
             */
            this._templator = data.templator;

            /**
             * @type {import('./bull.layouter.js').default}
             * @private
             */
            this._layouter = data.layouter;

            /**
             * @type {(function(): void)|null}
             * @private
             */
            this._onReady = data.onReady || null;

            /**
             * @type {Object|null}
             * @private
             */
            this._helper = data.helper || null;

            /**
             * @type {Object}
             * @private
             */
            this._preCompiledTemplates = data.preCompiledTemplates || {};

            this.events = _.clone(this.events || {});
            this.notToRender = ('notToRender' in this.options) ? this.options.notToRender : this.notToRender;

            this.nestedViews = {};
            /** @private */
            this._nestedViewDefs = {};

            if (this._waitViewList == null) {
                /** @private */
                this._waitViewList = [];
            }

            /** @private */
            this._waitPromiseCount = 0;

            if (this._readyConditionList == null) {
                /** @private */
                this._readyConditionList = [];
            }

            this.optionsToPass = this.options.optionsToPass || this.optionsToPass || [];

            const merge = function (target, source) {
                for (const prop in source) {
                    if (typeof target === 'object') {
                        if (prop in target) {
                            merge(target[prop], source[prop]);
                        } else {
                            target[prop] = source[prop];
                        }
                    }
                }

                return target;
            };

            if (this.views || this.options.views) {
                this.views = merge(this.options.views || {}, this.views || {});
            }

            this.init();
            this.setup();
            this.setupFinal();

            this.template = this.options.template || this.template;

            /** @private */
            this._layoutDefs = this.options.layoutDefs || this.options._layout;
            /**
             * @private
             * @type {Object|null}
             */
            this.layoutData = this.options.layoutData || this.layoutData;
            /**
             * @type {string|null}
             * @private
             */
            this._template = this.templateContent || this.options.templateContent || this._template;

            if (this._template != null && this._templator.compilable) {
                /** @private */
                this._templateCompiled = this._templator.compileTemplate(this._template);
            }

            if (this._elementSelector) {
                this.setElementInAdvance(this._elementSelector);
            }

            const loadNestedViews = () => {
                this._loadNestedViews(() => {
                    this._nestedViewsFromLayoutLoaded = true;

                    this._tryReady();
                });
            };

            if (this._layoutDefs !== null) {
                loadNestedViews();

                return;
            }

            if (this.views != null) {
                loadNestedViews();

                return;
            }

            this._nestedViewsFromLayoutLoaded = true;

            this._tryReady();
        }

        /**
         * Compose template data. A key => value result will be passed to
         * a template.
         *
         * @protected
         * @returns {Object.<string, *>|{}}
         */
        data() {
            return {};
        }

        /**
         * A view content.
         *
         * @return {VNode|undefined}
         * @protected
         * @experimental
         */
        content() {
            return undefined;
        }

        /**
         * To be called in the content method of a parent view to get the child content.
         *
         * @return {VNode|undefined}
         * @experimental
         */
        node() {
            if (!this.useVirtualDom) {
                return this._nodeNonVirtualDom();
            }

            this._vNode = this.content();

            this._vNode.data = this._vNode.data || {};

            if (this._vNode.sel) {
                if (!this._vNode.data.dataset) {
                    this._vNode.data.dataset = {};
                }

                this._vNode.data.dataset.viewCid = this.cid;
            }

            return this._vNode;
        }


        /**
         * @type {VNode|undefined}
         * @private
         */
        _memoryVnode

        /**
         * @return {VNode}
         * @private
         */
        _nodeNonVirtualDom() {
            if (this._memoryVnode) {
                this._memoryVnode.data.hook.prepatch = (oldVNode) => {
                    const nodes = this._preparedElement.content.childNodes;

                    const first = nodes[0];

                    if (this.isStandaloneComponent) {
                        const element = oldVNode.elm;

                        if (!(first instanceof HTMLElement)) {
                            return;
                        }

                        first.dataset.viewCid = this.cid;

                        this._memoryVnode.elm = first;

                        if (element instanceof HTMLElement) {
                            element.replaceWith(first);

                            this._setElementInternal(first);
                        }
                    } else {
                        const element = oldVNode.elm;

                        const parent = ('parent' in element) ? element.parent : null;

                        if (element instanceof DocumentFragment && parent instanceof HTMLElement) {
                            parent.childNodes.forEach(it => it.remove());
                        }

                        const fragment = this._preparedElement.content;

                        if (parent instanceof HTMLElement) {
                            parent.append(fragment);

                            this._setElementInternal(parent);
                        }

                        this._memoryVnode.elm = fragment;

                        fragment.parent = parent;
                    }
                };

                // The same VNode instance to prevent patching.
                return this._memoryVnode;
            }

            // Using the template instead of a fragment for non-component views to make use of hooks.

            return h('template', {
                dataset: {viewCid: this.cid},
                key: this.cid,
                hook: {
                    insert: (vNode) => {
                        const template = vNode.elm;

                        if (!(template instanceof HTMLTemplateElement)) {
                            throw new Error("Bad template element.");
                        }

                        const nodes = this._preparedElement.content.childNodes;

                        const first = nodes[0];

                        if (this.isStandaloneComponent) {
                            if (!first) {
                                return;
                            }

                            vNode.elm = first;

                            template.replaceWith(first);

                            if (first instanceof HTMLElement) {
                                this._setElementInternal(first);
                            }
                        } else {
                            const fragment = this._preparedElement.content;

                            template.replaceWith(fragment);

                            // Snabbdom relies on the custom property 'parent'.
                            // Not sure whether it's actually needed.
                            fragment.parent = first.parentElement;

                            vNode.elm = fragment;
                            vNode.sel = undefined;
                            vNode.children = [];

                            if (first.parentElement) {
                                this._setElementInternal(first.parentElement);
                            }
                        }

                        if (this.isStandaloneComponent) {
                            vNode.elm = first;

                            if (first instanceof HTMLElement) {
                                first.dataset.viewCid = this.cid;
                            }
                        } else {
                            if (first.parentElement) {
                                first.parentElement.dataset.viewCid = this.cid;
                            }
                        }

                        this._memoryVnode = vNode;

                        this._memoryVnode.data.hook.destroy = () => {
                            this._memoryVnode = undefined;
                        };
                    },
                }
            });
        }

        /**
         * Initialize the view. Is invoked before #setup.
         *
         * @protected
         */
        init() {}

        /**
         * Set up the view. Is invoked after #init.
         *
         * @protected
         */
        setup() {}

        /**
         * Additional setup. Is invoked after #setup.
         * Useful to let developers override setup logic w/o needing to call
         * a parent method in right order.
         *
         * @protected
         */
        setupFinal() {}

        /**
         * Set a view container element if it doesn't exist yet. It will call setElement after render.
         *
         * @param {string} fullSelector A full DOM selector.
         * @protected
         */
        setElementInAdvance(fullSelector) {
            if (this._setElementInAdvancedInProcess) {
                return;
            }

            this._setElementInAdvancedInProcess = true;

            this.on('after:render-internal', () => {
                this._setElementInAdvancedInProcess = false;

                if (this.element && elementDelegatedMap.get(this.element)) {
                    return;
                }

                this.setElement(fullSelector);
            });
        }

        /**
         * Get a full DOM element selector.
         *
         * @public
         * @return {string|null}
         */
        getSelector() {
            return this._elementSelector || null
        }

        /**
         * Set a full DOM element selector.
         *
         * @public
         * @param {string} selector A selector.
         */
        setSelector(selector) {
            this._elementSelector = selector;

            // For backward compatibility.
            this.options.el = selector;
        }

        /**
         * Checks whether the view has been already rendered
         *
         * @public
         * @return {boolean}
         */
        isRendered() {
            return this._isRendered;
        }

        /**
         * Checks whether the view has been fully rendered (afterRender has been executed).
         *
         * @public
         * @return {boolean}
         */
        isFullyRendered() {
            return this._isFullyRendered;
        }

        /**
         * Whether the view is being rendered at the moment.
         *
         * @public
         * @return {boolean}
         */
        isBeingRendered() {
            return this._isBeingRendered;
        }

        /**
         * Whether the view is removed.
         *
         * @public
         * @return {boolean}
         */
        isRemoved() {
            return this._isRemoved;
        }

        /**
         * Cancel rendering.
         */
        cancelRender() {
            if (!this.isBeingRendered()) {
                return;
            }

            this._isRenderCanceled = true;
        }

        /**
         * Un-cancel rendering.
         */
        uncancelRender() {
            this._isRenderCanceled = false;
        }

        /**
         * Render the view.
         *
         * @param {function()} [callback] Deprecated. Use promise.
         * @return {Promise<this>}
         */
        render(callback) {
            this._isRendered = false;
            this._isFullyRendered = false;

            return new Promise(resolve => {
                this._getPreparedElement(element => {
                    if (this._isRenderCanceled) {
                        this._isRenderCanceled = false;
                        this._isBeingRendered = false;

                        return;
                    }

                    if (this.useVirtualDom) {
                        this._patchVNode(element);
                    } else if (this.isStandaloneComponent) {
                        this._renderComponentInDom(element);
                    } else {
                        this._renderInDom(element);
                    }

                    if (!this.element) {
                        const message = this._elementSelector ?
                            `Could not set element '${this._elementSelector}'.` :
                            `Could not set element. No selector.`;

                        console.warn(message);
                    }

                    if (!this.useVirtualDom && this._memoryVnode && this.isStandaloneComponent) {
                        this._memoryVnode.elm = this.element;
                    }

                    if (this.element) {
                        this._afterRender();
                    }


                    if (typeof callback === 'function') {
                        callback();
                    }

                    resolve(this);
                });
            });
        }

        /**
         * @param {VNode} vNode
         * @param {boolean} [fromNotVirtualDom]
         * @internal
         */
        _patchVNode(vNode, fromNotVirtualDom = false) {
            if (fromNotVirtualDom) {
                this.element = null;
            }

            if (!this.element && this._elementSelector) {
                this._setElement(this._elementSelector);
            }

            if (!this.element) {
                return;
            }

            if (vNode.sel) {
                if (!vNode.data.dataset) {
                    vNode.data.dataset = {};
                }

                vNode.data.dataset.viewCid = this.cid;
            }

            let target = this._vNode || this.element;

            if (!vNode.sel && !this._vNode && !fromNotVirtualDom) {
                const template = document.createElement('template');
                this.element.append(template);

                target = template;
            }

            if (!vNode.sel) {
                this.element.setAttribute('data-view-cid', this.cid);
            }

            patch(target, vNode);

            if (fromNotVirtualDom) {
                this.element = null;

                this.setElementInAdvance(this._elementSelector);
            }

            this._vNode = vNode;

            this._visitSubViewsAfterPatch();
        }

        /**
         * @internal
         */
        _visitSubViewsAfterPatch() {
            // @todo Check performance.
            for (const view of Object.values(this.nestedViews)) {
                if (view.useVirtualDom) {
                    /** @type {HTMLElement|DocumentFragment|null} */
                    let element = view._vNode.elm;

                    if (element instanceof DocumentFragment && ('parent' in element)) {
                        // The 'parent' is not in the DOM API, it's added by Snabbdom.
                        element = element.parent || null;
                    }

                    view._setElementInternal(element);

                    if (element && !element.dataset.viewCid) {
                        element.setAttribute('data-view-cid', view.cid);
                    }
                }
                // @todo Set data-view-cid for non-virtual-dom children.

                view._visitSubViewsAfterPatch();
            }
        }

        /**
         * @param {HTMLTemplateElement} element
         * @private
         */
        _renderComponentInDom(element) {
            if (!this.element) {
                if (!this._elementSelector) {
                    console.warn(`Can't render component. No DOM selector.`);

                    return;
                }

                this._setElement(this._elementSelector);
            }

            if (!this.element) {
                console.warn(`Can't render component. No DOM element.`);

                return;
            }

            const newElement = element.content.children[0];

            const parent = this.element.parentElement;
            parent.replaceChild(newElement, this.element);

            this._setElementInternal(newElement);

            this.element.setAttribute('data-view-cid', this.cid);

            this.undelegateEvents();
            this._delegateEvents();
        }

        /**
         * @param {HTMLTemplateElement} element
         * @private
         */
        _renderInDom(element) {
            if (!this.element && this._elementSelector) {
                this.setElement(this._elementSelector);
            } else if (this._elementSelector) {
                this.undelegateEvents();
                this._delegateEvents();
            }

            if (!this.element) {
                return;
            }

            this.element.setAttribute('data-view-cid', this.cid);

            const childNodes = element.content.childNodes;

            this.element.replaceChildren(...childNodes);
        }


        /**
         * @private
         */
        _keepElementOnRender = false

        /**
         * Re-render the view.
         *
         * @param {ReRenderOptions|true} [options] Options.
         * @return {Promise<this>}
         */
        reRender(options = {}) {
            if (typeof options !== 'object') {
                options = {force: options};
            }

            if (reRenderViewMap.has(this)) {
                return reRenderViewMap.get(this);
            }

            const hasKeep = options.keep && options.keep.length;
            const force = options.force ?? false;
            const keep = options.keep;

            const process = () => {
                if (hasKeep && (this.isRendered() || this.isBeingRendered())) {
                    for (const key of keep) {
                        const subView = this.getView(key);

                        if (!subView) {
                            continue;
                        }

                        subView._keepElementOnRender = true;
                    }
                }

                if (this.isRendered()) {
                    return this.render();
                }

                if (this.isBeingRendered()) {
                    return new Promise((resolve, reject) => {
                        this.once('after:render', () => {
                            this.render()
                                .then(() => resolve(this))
                                .catch(reject);
                        });
                    });
                }

                if (force) {
                    return this.render();
                }

                // Don't reject, preventing an exception on a non-caught promise.
                return new Promise(() => {});
            };

            if (!options.buffer) {
                return process();
            }

            let resolvePromise;
            let rejectPromise;

            const promise = new Promise((resolve, reject) => {
                resolvePromise = resolve;
                rejectPromise = reject;
            });

            reRenderViewMap.set(this, promise);

            queueMicrotask(() => {
                process()
                    .then(() => {
                        resolvePromise(this);
                    })
                    .catch(() => rejectPromise());

                reRenderViewMap.delete(this);
            });

            return promise;
        }

        /** @private */
        _afterRender() {
            this._isBeingRendered = false;

            this.trigger('after:render-internal', this);

            if (this.element) {
                this._isRendered = true;
            } else {
                return;
            }

            for (const key in this.nestedViews) {
                const nestedView = this.nestedViews[key];

                if (!nestedView.notToRender) {
                    nestedView._afterRender();
                }
            }

            this.afterRender();

            this.trigger('after:render', this);

            this._isFullyRendered = true;
        }

        /**
         * Executed after render.
         *
         * @protected
         */
        afterRender() {}

        /**
         * Proceed when rendered.
         *
         * @return {Promise<void>}
         */
        whenRendered() {
            if (this.isRendered()) {
                return Promise.resolve();
            }

            return new Promise(resolve => {
                this.once('after:render', () => resolve());
            });
        }

        /** @private */
        _tryReady() {
            if (this.isReady) {
                return;
            }

            if (this._wait) {
                return;
            }

            if (!this._nestedViewsFromLayoutLoaded) {
                return;
            }

            for (let i = 0; i < this._waitViewList.length; i++) {
                if (!this.hasView(this._waitViewList[i])) {
                    return;
                }
            }

            if (this._waitPromiseCount) {
                return;
            }

            for (let i = 0; i < this._readyConditionList.length; i++) {
                if (typeof this._readyConditionList[i] === 'function') {
                    if (!this._readyConditionList[i]()) {
                        return;
                    }
                }
                else {
                    if (!this._readyConditionList) {
                        return;
                    }
                }
            }

            this._makeReady();
        }

        /** @private */
        _makeReady() {
            this.isReady = true;
            this.trigger('ready');

            if (typeof this._onReady === 'function') {
                this._onReady(this);
            }
        }

        /**
         * @private
         * @param {ViewNestedViewItemDefs[]} [list]
         */
        _addDefinedNestedViewDefs(list) {
            for (const name in this.views) {
                const o = _.clone(this.views[name]);

                o.name = name;

                list.push(o);

                this._nestedViewDefs[name] = o;
            }

            return list;
        }

        /**
         * @private
         * @return {ViewNestedViewItemDefs[]}
         */
        _getNestedViewDefsFromLayout() {
            const itemList = this._layouter.findNestedViews(this._layoutDefs);

            if (Object.prototype.toString.call(itemList) !== '[object Array]') {
                throw new Error(`Bad layout. It should be an array.`);
            }

            const nestedViewDefsFiltered = [];

            for (const item of itemList) {
                const key = item.name;

                this._nestedViewDefs[key] = item;

                if ('view' in item && item.view === true) {
                    if (!('template' in item)) {
                        continue;
                    }
                }

                nestedViewDefsFiltered.push(item);
            }

            return nestedViewDefsFiltered;
        }

        /**
         * @private
         * @param {function()} callback
         */
        _loadNestedViews(callback) {
            const nestedViewDefs = this._layoutDefs != null ?
                this._getNestedViewDefsFromLayout() : [];

            this._addDefinedNestedViewDefs(nestedViewDefs);

            let count = nestedViewDefs.length;
            let loaded = 0;

            const tryReady = () => {
                if (loaded === count) {
                    callback();
                }
            };

            tryReady();

            nestedViewDefs.forEach(/** ViewNestedViewItemDefs */def => {
                const key = def.name;
                let viewName = this._factory.defaultViewName;
                let view;

                if ('view' in def) {
                    if (def.view != null && typeof def.view === 'object') {
                        view = def.view;
                    } else {
                        viewName = def.view;
                    }
                }

                if (viewName === false) {
                    loaded++;
                    tryReady();

                    return;
                }

                if (typeof view === 'object') {
                    this.assignView(key, view, def.selector)
                        .then(() => {
                            loaded++;
                            tryReady();
                        });

                    return;
                }

                let options = {};

                if ('template' in def) {
                    options.template = def.template;
                }

                // noinspection JSUnresolvedReference
                const fullSelector = def.fullSelector || /** @type {string} */def.el;

                if (fullSelector) {
                    options.fullSelector = fullSelector;
                } else if ('selector' in def) {
                    options.selector = def.selector;
                }

                if ('options' in def) {
                    options = {...options, ...def.options};
                }

                if (this.model) {
                    options.model = this.model;
                }

                if (this.collection) {
                    options.collection = this.collection;
                }

                for (const k in this.optionsToPass) {
                    const name = this.optionsToPass[k];

                    options[name] = this.options[name];
                }

                this._factory.create(viewName, options, view => {
                    if ('notToRender' in def) {
                        view.notToRender = def.notToRender;
                    }

                    this.setView(key, view);

                    loaded++;
                    tryReady();
                });
            });
        }

        /**
         * @private
         * @return {Object.<string, *>}
         */
        _getData() {
            if (typeof this.data === 'function') {
                return this.data();
            }

            return this.data;
        }

        /**
         * @private
         * @return {{
         *     key: string,
         *     view: View,
         * }[]}
         */
        _getNestedViewsAsArray() {
            const nestedViewsArray = [];

            for (const key in this.nestedViews) {
                nestedViewsArray.push({
                    key: key,
                    view: this.nestedViews[key],
                });
            }

            return nestedViewsArray;
        }

        /**
         * @type {HTMLTemplateElement}
         * @private
         */
        _preparedElement

        /**
         * @typedef {Record} Bull~nestedItem
         * @property {HTMLTemplateElement|VNode} element A template or VNode.
         * @property {View} view A view.
         */

        /**
         * @private
         * @param {function(Object.<string, Bull~nestedItem>)} callback
         */
        _getNestedViewsMap(callback) {
            const data = {};
            const items = this._getNestedViewsAsArray();

            let loaded = 0;
            let count = items.length;

            const tryReady = () => {
                if (loaded === count) {
                    callback(data);
                }
            };

            tryReady();

            items.forEach(item => {
                const key = item.key;
                const view = item.view;

                view._preparedElement = undefined;

                if (view.notToRender || view._keepElementOnRender) {
                    const templateElement = this._createPlaceholderElement(view.cid);

                    data[key] = {
                        element: templateElement,
                        view: view,
                    };

                    if (view._keepElementOnRender && view.element) {
                        if (view.isStandaloneComponent) {
                            templateElement.content.appendChild(view.element);
                        } else {
                            templateElement.content.append(...view.element.childNodes);
                        }

                        view._keepElementOnRender = false; // ?
                    }

                    loaded++;
                    tryReady();

                    return;
                }

                view._getPreparedElement(element => {
                    data[key] = {
                        element: element,
                        view: view,
                    };

                    view._preparedElement = element;

                    loaded++;
                    tryReady();
                });
            });
        }

        /**
         * Provides the ability to modify template data right before render.
         *
         * @param {Object.<string, *>} data Data.
         * @protected
         */
        handleDataBeforeRender(data) {}

        /**
         * Called each time before render. Should be extended as async.
         *
         * @protected
         * @return {Promise|undefined}
         */
        prepareRender() {}

        /**
         * @public
         * @param {ViewGetPreparedElementCallback} callback.
         * @internal
         */
        _getPreparedElement(callback) {
            this._isBeingRendered = true;
            this.trigger('render', this);

            // Promise is avoided when not necessary to preserve execution flow.
            // Render can be processed synchronously when all data is ready.
            // Maybe in future this should be changed to process always asynchronously
            // but this would require extensive testing.

            const preparePromise = this.prepareRender();

            const proceed = () => {
                this._getNestedViewsMap(nestedMap => {
                    if (this.useVirtualDom) {
                        const vNode = this.content() || h('!');

                        callback(vNode);

                        return;
                    }

                    const data = {...this._getData()};

                    for (const [key, item] of Object.entries(nestedMap)) {
                        const cid = item.view.cid;

                        data[key] = `<template data-view-cid="${cid}"></template>`;
                    }

                    if (this.collection || null) {
                        data.collection = this.collection;
                    }

                    if (this.model || null) {
                        data.model = this.model;
                    }

                    data.viewObject = this;

                    this.handleDataBeforeRender(data);

                    this._getTemplate(template => {
                        const html = this._renderer.render(template, data);

                        const templateElement = document.createElement('template');
                        templateElement.innerHTML = html;

                        const templateContent = templateElement.content;

                        for (const item of Object.values(nestedMap)) {
                            const element = item.element;
                            const cid = item.view.cid;

                            const placeholder = templateContent.querySelector(`template[data-view-cid="${cid}"]`);

                            if (!placeholder) {
                                continue;
                            }

                            this._prepareNestedElementInPlaceholder(item, placeholder, element);
                        }

                        if (!this.isStandaloneComponent) {
                            callback(templateElement);

                            return;
                        }

                        const root = document.createElement('template');

                        root.content.appendChild(templateContent.childNodes[0]);

                        callback(root);
                    });
                });
            };

            if (preparePromise) {
                preparePromise.then(() => proceed());

                return;
            }

            proceed();
        }

        /**
         * @private
         * @param {Bull~nestedItem} item
         * @param {HTMLTemplateElement} placeholder
         * @param {HTMLTemplateElement} element
         */
        _prepareNestedElementInPlaceholder(item, placeholder, element) {
            if (item.view.useVirtualDom) {
                const vNode = /** @type {VNode} */item.element;
                const view = item.view;

                if (vNode.sel) {
                    if (!vNode.data.dataset) {
                        vNode.data.dataset = {};
                    }

                    vNode.data.dataset.viewCid = item.view.cid;
                }

                this.once('after:render-internal', () => {
                    const container = this.element.querySelector(`[data-view-cid="${view.cid}"]`);

                    if (!container) {
                        return;
                    }

                    view._vNode = undefined;

                    view._patchVNode(vNode, true);

                    if (!vNode.sel && vNode.elm && ('parent' in vNode.elm)) {
                        const parent = /** @type {HTMLElement} */vNode.elm.parent;

                        parent.dataset.viewCid = view.cid;
                    }
                });

                return;
            }

            if (item.view.isStandaloneComponent) {
                let newElement = placeholder;

                if (element.content.children.length) {
                    newElement = element.content.children[0];

                    placeholder.replaceWith(newElement);
                }

                item.view._setElementInternal(newElement);

                newElement.setAttribute('data-view-cid', item.view.cid);

                return;
            }

            const parent = placeholder.parentElement;

            placeholder.replaceWith(...element.content.childNodes);

            item.view._setElementInternal(parent || undefined);

            if (parent) {
                parent.setAttribute('data-view-cid', item.view.cid);
            }
        }

        /**
         * @param {HTMLElement|undefined} element
         * @private
         */
        _setElementInternal(element) {
            this.element = element;
            this.$el = $(element);

            /**
             * @todo Remove.
             * @deprecated
             */
            this.el = element;
        }

        /**
         * @protected
         * @return {string|null}
         * @internal
         */
        _getTemplateName() {
            return this.template || null;
        }

        /** @private */
        _getLayoutData() {
            return this.layoutData;
        }

        /**
         * @private
         * @param {function(*)} callback
         */
        _getTemplate(callback) {
            if (
                this._templator &&
                this._templator.compilable &&
                this._templateCompiled !== null
            ) {
                callback(this._templateCompiled);

                return;
            }

            const _template = this._template || null;

            if (_template !== null) {
                callback(_template);

                return;
            }

            const templateName = this._getTemplateName();

            if (
                templateName &&
                templateName in (this._preCompiledTemplates || {})
            ) {
                callback(this._preCompiledTemplates[templateName]);

                return;
            }

            let layoutOptions = {};

            if (!templateName) {
                layoutOptions = {
                    data: this._getLayoutData(),
                    layout: this._layoutDefs,
                };
            }

            this._templator.getTemplate(templateName, layoutOptions, callback);
        }

        /** @private */
        _updatePath(parentPath, viewKey) {
            this._path = parentPath + '/' + viewKey;

            for (const key in this.nestedViews) {
                this.nestedViews[key]._updatePath(this._path, key);
            }
        }

        /**
         * @private
         * @param {string} key
         * @return {string|null}
         */
        _getSelectorForNestedView(key) {
            if (!(key in this._nestedViewDefs)) {
                return null;
            }

            if ('id' in this._nestedViewDefs[key]) {
                return '#' + this._nestedViewDefs[key].id;
            }

            const fullSelector = this._nestedViewDefs[key].fullSelector ||
                this._nestedViewDefs[key].el;

            if (fullSelector) {
                return fullSelector;
            }

            const currentEl = this.getSelector();

            if (!currentEl) {
                return null;
            }

            if ('selector' in this._nestedViewDefs[key]) {
                return currentEl + ' ' + this._nestedViewDefs[key].selector;
            }

            return `${currentEl} [data-view="${key}"]`;
        }

        /**
         * Whether the view has a nested view.
         *
         * @param {string} key A view key.
         * @return {boolean}
         */
        hasView(key) {
            return key in this.nestedViews;
        }

        // noinspection JSValidateJSDoc
        /**
         * Get a nested view.
         *
         * @param {string} key A view key.
         * @return {T|null}
         * @template {View} [T=View]
         */
        getView(key) {
            if (key in this.nestedViews) {
                // noinspection JSValidateTypes
                return this.nestedViews[key];
            }

            return null;
        }

        /**
         * Get a nested view key by a view instance.
         *
         * @param {View} view A view.
         * @return {string|null}
         */
        getViewKey(view) {
            for (const key in this.nestedViews) {
                if (view === this.nestedViews[key]) {
                    return key;
                }
            }

            return null;
        }

        /**
         * Assign a view instance as nested.
         *
         * @param {string} key A view key.
         * @param {View} view A view.
         * @param {string} [selector] A relative selector.
         * @return {Promise<View>}
         */
        assignView(key, view, selector) {
            this.clearView(key);

            this._viewPromiseHash = this._viewPromiseHash || {};
            let promise = null;

            promise = this._viewPromiseHash[key] = new Promise(resolve => {
                if (!this.isReady) {
                    this.waitForView(key);
                }

                if (!selector && !view.getSelector()) {
                    selector = `[data-view-cid="${view.cid}"]`;
                }

                if (selector) {
                    view.setSelector(this.getSelector() + ' ' + selector);
                }

                view._initialize({
                    factory: this._factory,
                    layouter: this._layouter,
                    templator: this._templator,
                    renderer: this._renderer,
                    helper: this._helper,
                    onReady: () => this._assignViewCallback(key, view, resolve, promise),
                });
            });

            return promise;
        }

        // noinspection JSValidateJSDoc
        /**
         * Create a nested view. The important method.
         *
         * @param {string} key A view key.
         * @param {string} viewName A view name/path.
         * @param {ViewOptions} options View options. Custom options can be passed as well.
         * @param {Function} [callback] Deprecated. Use a promise. Invoked once a nested view is ready (loaded).
         * @param {boolean} [wait=true] Set false if no need a parent view to wait till nested view loaded.
         * @return {Promise<T>}
         * @template {View} [T=View]
         */
        createView(key, viewName, options, callback, wait) {
            this.clearView(key);

            this._viewPromiseHash = this._viewPromiseHash || {};

            let promise = null;

            promise = this._viewPromiseHash[key] = new Promise(resolve => {
                wait = (typeof wait === 'undefined') ? true : wait;

                if (wait) {
                    this.waitForView(key);
                }

                options = options || {};

                // noinspection JSUnresolvedReference
                const fullSelector = options.fullSelector || options.el;

                if (!fullSelector && options.selector) {
                    options.fullSelector = this.getSelector() + ' ' + options.selector;
                }

                this._factory.create(viewName, options, view => {
                    if (!options.fullSelector && !fullSelector) {
                        const fullSelector = `${this.getSelector()} [data-view-cid="${view.cid}"]`;

                        view.setSelector(fullSelector);
                    }

                    this._assignViewCallback(
                        key,
                        view,
                        resolve,
                        promise,
                        callback,
                        options.setViewBeforeCallback
                    );
                });
            });

            return promise;
        }

        /**
         * @param {string} key
         * @param {View} view
         * @param {function} resolve
         * @param {Promise} promise
         * @param {function} [callback]
         * @param {boolean} [setViewBeforeCallback]
         * @private
         */
        _assignViewCallback(
            key,
            view,
            resolve,
            promise,
            callback,
            setViewBeforeCallback
        ) {
            const previousView = this.getView(key);

            if (previousView) {
                previousView.cancelRender();
            }

            delete this._viewPromiseHash[key];

            // noinspection JSUnresolvedReference
            if (promise && promise._isToCancel) {
                if (!view.isRemoved()) {
                    view.remove();
                }

                return;
            }

            let isSet = false;

            if (this._isRendered || setViewBeforeCallback) {
                this.setView(key, view);

                isSet = true;
            }

            if (typeof callback === 'function') {
                callback.call(this, view);
            }

            resolve(view);

            if (!this._isRendered && !setViewBeforeCallback && !isSet) {
                this.setView(key, view);
            }
        }

        /**
         * Set a nested view.
         *
         * @param {string} key A view key.
         * @param {View} view A view name/path.
         * @param {string} [fullSelector] A full DOM selector for a view container.
         */
        setView(key, view, fullSelector) {
            fullSelector = fullSelector || this._getSelectorForNestedView(key) || view.getSelector();

            if (fullSelector) {
                this.isRendered() ?
                    view.setElement(fullSelector) :
                    view.setElementInAdvance(fullSelector);
            }

            if (key in this.nestedViews) {
                this.clearView(key);
            }

            this.nestedViews[key] = view;

            view._parentView = this;
            view._updatePath(this._path, key);

            this._tryReady();
        }

        /**
         * Clear a nested view. Initiates removal of the nested view.
         *
         * @param {string} key A view key.
         */
        clearView(key) {
            if (key in this.nestedViews) {
                this.nestedViews[key].remove();

                delete this.nestedViews[key];
            }

            this._viewPromiseHash = this._viewPromiseHash || {};

            const previousPromise = this._viewPromiseHash[key];

            if (previousPromise) {
                previousPromise._isToCancel = true;
            }
        }

        /**
         * Removes a nested view for cases when it's supposed that this view can be re-used in the future.
         *
         * @param {string} key A view key.
         */
        unchainView(key) {
            if (key in this.nestedViews) {
                this.nestedViews[key]._parentView = null;
                this.nestedViews[key].undelegateEvents();

                delete this.nestedViews[key];
            }
        }

        /**
         * Get a parent view.
         *
         * @return {View}
         */
        getParentView() {
            return this._parentView;
        }

        /**
         * Has a parent view.
         *
         * @return {boolean}
         */
        hasParentView() {
            return !!this._parentView;
        }

        /**
         * Add a condition for the view getting ready.
         *
         * @param {(Function|boolean)} condition A condition.
         */
        addReadyCondition(condition) {
            this._readyConditionList.push(condition);
        }

        /**
         * Wait for a nested view.
         *
         * @protected
         * @param {string} key A view key.
         */
        waitForView(key) {
            this._waitViewList.push(key);
        }

        /**
         * Makes the view to wait for a promise (if a Promise is passed as a parameter).
         * Adds a wait condition if true is passed. Removes the wait condition if false.
         *
         * @protected
         * @param {Promise|boolean} wait A wait-promise or true/false.
         */
        wait(wait) {
            if (typeof wait === 'object' && (wait instanceof Promise || typeof wait.then === 'function')) {
                this._waitPromiseCount++;

                wait.then(() => {
                    this._waitPromiseCount--;
                    this._tryReady();
                });

                return;
            }

            if (typeof wait === 'function') {
                this._waitPromiseCount++;

                const promise = new Promise(resolve => {
                    // noinspection JSUnresolvedReference
                    resolve(wait.call(this));
                });

                promise.then(() => {
                    this._waitPromiseCount--;
                    this._tryReady();
                });

                return promise;
            }

            if (wait) {
                this._wait = true;

                return;
            }

            this._wait = false;
            this._tryReady();
        }

        /**
         * @private
         * @param {string} [cid]
         * @return {HTMLTemplateElement}
         */
        _createPlaceholderElement(cid) {
            const placeholder = document.createElement('template');
            placeholder.setAttribute('data-view-cid', cid || this.cid);

            return placeholder;
        }

        /** @private */
        _replaceWithPlaceholderElement() {
            if (!this.element) {
                return;
            }

            const parent = this.element.parentElement;

            parent.replaceChild(this._createPlaceholderElement(), this.element);
        }

        /**
         * Remove the view and all nested tree. Removes the element from DOM. Triggers the 'remove' event.
         *
         * @public
         * @param {boolean} [dontEmpty] Skips emptying the element container.
         */
        remove(dontEmpty) {
            this.cancelRender();

            for (const key in this.nestedViews) {
                this.clearView(key);
            }

            this.trigger('remove');
            this.onRemove();
            this.off();

            if (!dontEmpty) {
                this.isStandaloneComponent ?
                    this._replaceWithPlaceholderElement() :
                    this.$el.empty();
            }

            this.stopListening();
            this.undelegateEvents();

            if (this.model && typeof this.model.off === 'function') {
                this.model.off(null, null, this);
            }

            if (this.collection && typeof this.collection.off === 'function') {
                this.collection.off(null, null, this);
            }

            this._isRendered = false;
            this._isFullyRendered = false;
            this._isBeingRendered = false;
            this._isRemoved = true;
            this._vNode = undefined;

            this.element = undefined;
            this.$el = $();
            // noinspection JSDeprecatedSymbols
            this.el = undefined;

            return this;
        }

        /**
         * Called on view removal.
         *
         * @protected
         */
        onRemove() {}

        /** @private */
        _setElement(fullSelector) {
            if (this.element) {
                this._setElementInternal(this.element);

                return;
            }

            if (typeof fullSelector === 'string') {
                const parentView = this.getParentView();

                if (
                    parentView &&
                    parentView.isRendered() &&
                    parentView.element &&
                    parentView.getSelector() &&
                    fullSelector.indexOf(parentView.getSelector()) === 0
                ) {
                    const subSelector = fullSelector.slice(parentView.getSelector().length);

                    this.element = parentView.element.querySelector(`:scope ${subSelector}`);

                    this._setElementInternal(this.element);

                    return;
                }
            }

            this.element = document.querySelector(fullSelector);

            this._setElementInternal(this.element);
        }

        /**
         * Propagate an event to nested views.
         *
         * @public
         * @param {...*} parameters
         */
        propagateEvent(...parameters) {
            this.trigger.apply(this, arguments);

            for (const key in this.nestedViews) {
                const view = this.nestedViews[key];

                view.propagateEvent.apply(view, arguments);
            }
        }

        /**
         * Set a template. Experimental.
         *
         * @protected
         * @param {string} [template]
         */
        setTemplate(template) {
            this.template = template;

            this._templateCompiled = null;
        }

        /**
         * Set template content. Experimental.
         *
         * @protected
         * @param {string} templateContent
         */
        setTemplateContent(templateContent) {
            this._templateCompiled = this._templator.compileTemplate(templateContent);
        }

        /**
         * Subscribe to an event.
         *
         * @param {ViewEvents|string} name An event.
         * @param {EventsCallback} callback A callback.
         */
        on(name, callback) {
            // The context argument is needed.
            Events.on.call(this, name, callback, arguments[2]);

            return this;
        }

        /**
         * Subscribe to an event. Fired once.
         *
         * @param {ViewEvents|string} name An event.
         * @param {EventsCallback} callback A callback.
         */
        once(name, callback) {
            // The context argument is needed.
            Events.once.call(this, name, callback, arguments[2]);

            return this;
        }

        /**
         * Unsubscribe from an event or all events.
         *
         * @param {ViewEvents|string} [name] From a specific event.
         * @param {EventsCallback} [callback] From a specific callback.
         */
        off(name, callback) {
            // The context argument is needed.
            Events.off.call(this, name, callback, arguments[2]);

            return this;
        }

        /**
         * Subscribe to an event of other object.
         *
         * @param {Object} other What to listen.
         * @param {ViewEvents|string} name An event.
         * @param {EventsCallback} callback A callback.
         */
        listenTo(other, name, callback) {
            Events.listenTo.call(this, other, name, callback);

            return this;
        }

        /**
         * Subscribe to an event of other object. Fired once. Will be automatically unsubscribed on view removal.
         *
         * @param {Object} other What to listen.
         * @param {ViewEvents|string} name An event.
         * @param {EventsCallback} callback A callback.
         */
        listenToOnce(other, name, callback) {
            Events.listenToOnce.call(this, other, name, callback);

            return this;
        }

        /**
         * Stop listening to other object. No arguments will remove all listeners.
         *
         * @param {Object} [other] To remove listeners to a specific object.
         * @param {ViewEvents|string} [name] To remove listeners to a specific event.
         * @param {EventsCallback} [callback] To remove listeners to a specific callback.
         */
        stopListening(other, name, callback) {
            Events.stopListening.call(this, other, name, callback);

            return this;
        }

        /**
         * Trigger an event.
         *
         * @param {string} name An event.
         * @param {...*} parameters Arguments.
         */
        trigger(name, ...parameters) {
            Events.trigger.call(this, name, ...parameters);

            return this;
        }
    }

    //Object.assign(View.prototype, Events);

    const isEsClass = fn => {
        return typeof fn === 'function' &&
            Object.getOwnPropertyDescriptor(fn, 'prototype')?.writable === false;
    };

    /** @type {any} */
    const V = View;

    // @ts-ignore
    V.extend = function (protoProps, staticProps) {
        const parent = this;

        let child;

        if (isEsClass(parent)) {
            const TemporaryHelperConstructor = function () {};

            child = function () {
                if (new.target) {
                    // noinspection JSCheckFunctionSignatures
                    const obj = Reflect.construct(parent, arguments, new.target);

                    for (const prop of Object.getOwnPropertyNames(obj)) {
                        if (typeof this[prop] !== 'undefined') {
                            obj[prop] = this[prop];
                        }
                    }

                    return obj;
                }

                // noinspection JSCheckFunctionSignatures
                return Reflect.construct(parent, arguments, TemporaryHelperConstructor);
            };

            _.extend(child, parent, staticProps);

            // noinspection JSUnresolvedReference
            child.prototype = _.create(parent.prototype, protoProps);
            child.prototype.constructor = child;
            // noinspection JSUnresolvedReference
            child.__super__ = parent.prototype;
            child.prototype.__isEs = true;

            TemporaryHelperConstructor.prototype = child.prototype;

            return child;
        }

        child = function () {
            // noinspection JSUnresolvedReference
            if (parent.prototype.__isEs) {
                // noinspection JSCheckFunctionSignatures
                return Reflect.construct(parent, arguments, new.target);
            }

            // noinspection JSUnresolvedReference
            return parent.apply(this, arguments);
        };

        _.extend(child, parent, staticProps);

        // noinspection JSUnresolvedReference
        child.prototype = _.create(parent.prototype, protoProps);
        child.prototype.constructor = child;
        // noinspection JSUnresolvedReference
        child.__super__ = parent.prototype;

        return child;
    };

    const delegateEventSplitter = /^(\S+)\s*(.*)$/;

    class Loader {

        /**
         * @param {{
         *     paths?: Object.<string, string>,
         *     exts?: Object.<string, string>,
         *     normalize?: Object.<string, string>,
         *     loaders?: Object.<string, function(*): void>,
         *     path?: function(string, string): void,
         *     isJson?: Object.<string, boolean>,
         * }}options
         */
        constructor(options) {
            options = {...options};

            this._paths = _.extend(this._paths, options.paths || {});
            this._exts = _.extend(this._exts, options.exts || {});
            this._normalize = _.extend(this._normalize, options.normalize || {});
            this._isJson = _.extend(this._isJson, options.isJson || {});
            this._externalLoaders = _.extend(this._externalLoaders, options.loaders || {});
            this._externalPathFunction = options.path || null;
        }

        _exts = {
            layout: 'json',
            template: 'tpl',
            layoutTemplate: 'tpl',
        }

        _paths = {
            layout: 'layouts',
            template: 'templates',
            layoutTemplate: 'templates/layouts',
        }

        _isJson = {
            layout: true,
        }

        _externalLoaders = {
            layout: null,
            template: null,
            layoutTemplate: null,
        }

        _externalPathFunction = null

        _normalize = {
            layouts: function (name) {
                return name;
            },
            templates: function (name) {
                return name;
            },
            layoutTemplates: function (name) {
                return name;
            },
        }

        getFilePath(type, name) {
            if (!(type in this._paths) || !(type in this._exts)) {
                throw new TypeError("Unknown resource type \"" + type + "\" requested in Bull.Loader.");
            }

            let namePart = name;

            if (type in this._normalize) {
                namePart = this._normalize[type](name);
            }

            let pathPart = this._paths[type];

            if (pathPart.substr(-1) === '/') {
                pathPart = pathPart.substr(0, pathPart.length - 1);
            }

            return pathPart + '/' + namePart + '.' + this._exts[type];
        }

        _callExternalLoader(type, name, callback) {
            if (type in this._externalLoaders && this._externalLoaders[type] !== null) {
                if (typeof this._externalLoaders[type] === 'function') {
                    this._externalLoaders[type](name, callback);

                    return true;
                }

                throw new Error("Loader for \"" + type + "\" in not a Function.");
            }

            return null;
        }

        load(type, name, callback) {
            let customCalled = this._callExternalLoader(type, name, callback);

            if (customCalled) {
                return;
            }

            let response, filePath;

            if (this._externalPathFunction != null) {
                filePath = this._externalPathFunction.call(this, type, name);
            } else {
                filePath = this.getFilePath(type, name);
            }

            filePath += '?_=' + new Date().getTime();

            let xhr = new XMLHttpRequest();

            xhr.open('GET', filePath, true);
            xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');

            xhr.onreadystatechange = () => {
                if (xhr.readyState === 4) {
                    response = xhr.responseText;

                    if (type in this._isJson) {
                        if (this._isJson[type]) {
                            let obj;

                            if (xhr.status === 404 || xhr.status === 403) {
                                throw new Error("Could not load " + type + " \"" + name + "\".");
                            }

                            try {
                                obj = JSON.parse(String(response));
                            }
                            catch (e) {
                                throw new SyntaxError(
                                    "Error while parsing " + type + " \"" + name + "\": (" + e.message + ").");
                            }

                            callback(obj);

                            return;
                        }
                    }

                    callback(response);
                }
            };

            xhr.send(null);
        }
    }

    /**
     * @alias Bull.Renderer
     */
    class Renderer {

        constructor(options) {
            options = options || {};

            this._render = options.method || this._render;
        }

        render(template, data) {
            return this._render.call(this, template, data);
        }

        _render(template, data) {
            return template(data, {allowProtoPropertiesByDefault: true});
        }
    }

    /**
     * @alias Bull.Layouter
     */
    class Layouter {

        /**
         * @param {Object} layoutDefs
         * @return {import('./bull.view.js').default[]}
         */
        findNestedViews(layoutDefs) {
            if (!layoutDefs) {
                throw new Error("Can not find nested views. No layout data and name.");
            }

            let layout = layoutDefs.layout;
            let viewPathList = [];

            const uniqName = (name, count) => {
                let modName = name;

                if (typeof count !== 'undefined') {
                    modName = modName + '_' + count;
                } else {
                    count = 0;
                }

                for (let i in viewPathList) {
                    if (viewPathList[i].name === modName) {
                        return uniqName(name, count + 1);
                    }
                }

                return modName;
            };

            const getDefsForNestedView = (defsInLayout) => {
                let defs = {};

                let params = [
                    'view',
                    'layout',
                    'notToRender',
                    'options',
                    'template',
                    'id',
                    'selector',
                    'el',
                ];

                for (let i in params) {
                    let param = params[i];

                    if (param in defsInLayout) {
                        defs[param] = defsInLayout[param];
                    }
                }

                if ('name' in defsInLayout) {
                    defs.name = uniqName(defsInLayout.name);
                }

                return defs;
            };

            const seekForViews = (tree) => {
                for (let key in tree) {
                    if (tree[key] == null || typeof tree[key] !== 'object') {
                        continue;
                    }

                    if ('view' in tree[key] || 'layout' in tree[key] || 'template' in tree[key]) {
                        let def = getDefsForNestedView(tree[key]);

                        if ('name' in def) {
                            viewPathList.push(def);
                        }

                        continue;
                    }

                    seekForViews(tree[key]);
                }
            };

            seekForViews(layout);

            return viewPathList;
        }
    }

    /**
     * @alias Bull.Templator
     */
    class Templator {

        /**
         * @param {{
         *   loader?: import('bull.loader').default,
         * }|null} data
         */
        constructor(data) {
            data = data || {};

            this._templates = {};
            this._layoutTemplates = {};

            /**
             * @type {import('bull.loader').default|null}
             * @private
             */
            this._loader = data.loader || null;

            if ('compilable' in data) {
                this.compilable = data.compilable;
            }
        }

        compilable = true

        _templates = null
        _layoutTemplates = null

        addTemplate(name, template) {
            this._templates[name] = template;
        }

        /**
         * @param {string|undefined} name
         * @param {{
         *     layout?: Object,
         *     data?: Object.<string, *>
         * }|undefined} layoutOptions
         * @param callback
         */
        getTemplate(name, layoutOptions,  callback) {
            layoutOptions = layoutOptions || {};

            if (!layoutOptions.layout && !name) {
                throw new Error(`Can not get template. Not enough data passed.`);
            }

            /**
             * @return {boolean}
             */
            const tryCache = () => {
                if (!name || layoutOptions.layout) {
                    return false;
                }

                const template = this._getCachedTemplate(name);

                if (!template) {
                    return false;
                }

                callback(template);

                return true;
            };

            if (tryCache()) {
                return;
            }

            let then = (template) => {
                if (tryCache()) {
                    // Prevents re-compiling when the same template was requested multiple times in parallel.
                    return;
                }

                if (this.compilable) {
                    template = this.compileTemplate(template);
                }

                this._templates[name] = template;

                callback(template);
            };

            if (layoutOptions.layout) {
                this._buildTemplate(layoutOptions.layout, layoutOptions.data, then);

                return;
            }

            this._loader.load('template', name, then);
        }

        compileTemplate(template) {
            if (typeof Handlebars !== 'undefined') {
                return Handlebars.compile(template);
            }

            return template;
        }

        _getCachedTemplate(templateName) {
            if (templateName in this._templates) {
                return this._templates[templateName];
            }

            return false;
        }

        _getCachedLayoutTemplate(layoutType) {
            if (layoutType in this._layoutTemplates) {
                return this._layoutTemplates[layoutType];
            }

            return false;
        }

        _cacheLayoutTemplate(layoutType, layoutTemplate) {
            this._layoutTemplates[layoutType] = layoutTemplate;
        }

        _buildTemplate(layoutDefs, data, callback) {
            let layoutType = layoutDefs.type || 'default';

            const proceed = layoutTemplate => {
                let injection = _.extend(layoutDefs, data || {});
                let template = _.template(layoutTemplate, injection);

                if (typeof template === 'function') {
                    template = template(injection);
                }

                callback(template);
            };

            let layoutTemplate = this._getCachedLayoutTemplate(layoutType);

            if (layoutTemplate) {
                proceed(layoutTemplate);

                return;
            }

            this._loader.load('layoutTemplate', layoutType, layoutTemplate => {
                this._cacheLayoutTemplate(layoutType, layoutTemplate);

                proceed(layoutTemplate);
            });
        }
    }

    let root = window;

    /**
     * @callback viewLoader
     * @param {string} viewName,
     * @param {function(): void} callback
     */

    /**
     * A view factory.
     *
     * @alias Bull.Factory
     */
    class Factory {

        /**
         * @param {{
         *   defaultViewName?: string,
         *   customLoader?: Object,
         *   customRenderer?: Object,
         *   customLayouter?: Object,
         *   customTemplator?: Object,
         *   helper?: Object,
         *   viewLoader?: function(string, function(import('./bull.view.js').default)),
         *   resources?: {
         *       loaders?: {
         *           template?: function(string, function(string)),
         *           layoutTemplate?: function(string, function(string)),
         *       }
         *   },
         *   preCompiledTemplates?: Object.<string, function()>,
         * }|null} options Configuration options.
         * <ul>
         *  <li>defaultViewName: {String} Default name for views when it is not defined.</li>
         *  <li>viewLoader: {Function} Function that loads view class ({Function} in javascript)
         *  by the given view name and callback function as parameters. Here you can load js code using sync XHR request.
         *  If not defined it will look up classes in window object.</li>
         *  <li>helper: {Object} View Helper that will be injected into all views.</li>
         *  <li>resources: {Object} Resources loading options: paths, exts, loaders. Example: <br>
         *    <i>{
         *      paths: { // Custom paths for resource files.
         *        templates: 'resources/templates',
         *        layoutTemplate: 'resources/templates/layouts',
         *      },
         *      exts: { // Custom extensions of resource files.
         *        templates: 'tpl',
         *      },
         *      loaders: {}, // Custom resources loading functions. Define it if some type of resources needs to be loaded
         *      path: function (type, name) {} // Custom path function. Should return path to the needed resource.
         *    }</i>
         *  </li>
         *  <li>rendering: {Object} Rendering options: method (Method is the custom function for a rendering.
         *  Define it if you want to use another templating engine. <i>Function (template, data)</i>).</li>
         *  <li>templating: {Object} Templating options: {bool} compilable (If templates are compilable (like Handlebars).
         *  True by default.)</li>
         * </ul>
         */
        constructor(options) {
            options = options || {};

            this.defaultViewName = options.defaultViewName || this.defaultViewName;

            this._loader = options.customLoader || new Loader(options.resources || {});
            this._renderer = options.customRenderer || new Renderer();
            this._layouter = options.customLayouter || new Layouter();
            this._templator = options.customTemplator || new Templator({loader: this._loader});

            this._helper = options.helper || null;

            this._viewClassHash = {};
            this._getViewClassFunction = options.viewLoader || this._getViewClassFunction;
            this._viewLoader = this._getViewClassFunction;
            this._preCompiledTemplates = options.preCompiledTemplates;
        }

        /** @private */
        defaultViewName = 'View'
        /** @private */
        _layouter = null
        /** @private */
        _templator = null
        /** @private */
        _renderer = null
        /** @private */
        _loader = null
        /** @private */
        _helper = null
        /** @private */
        _viewClassHash = null
        /** @private */
        _viewLoader = null

        /**
         * Create a view.
         *
         * @param {string} viewName A view name/path.
         * @param {import('./bull.view.js').ViewOptions} [options] Options.
         * @param {function(import('./bull.view.js').default)} [callback] Invoked once the view is ready.
         */
        create(viewName, options, callback) {
            this._getViewClass(viewName, viewClass => {
                if (typeof viewClass === 'undefined') {
                    throw new Error(`A view class '${viewName}' not found.`);
                }

                const view = new viewClass(options || {});

                this.prepare(view, callback);
            });
        }

        /**
         * Prepare a view instance.
         *
         * @param {import('./bull.view.js').default} view A view.
         * @param {function(import('./bull.view.js').default)} [callback] Invoked once the view is ready.
         */
        prepare(view, callback) {
            view._initialize({
                factory: this,
                layouter: this._layouter,
                templator: this._templator,
                renderer: this._renderer,
                helper: this._helper,
                preCompiledTemplates: this._preCompiledTemplates,
                onReady: callback,
            });
        }

        /** @private */
        _getViewClassFunction(viewName, callback) {
            let viewClass = root[viewName];

            if (typeof viewClass !== "function") {
                throw new Error("function \"" + viewClass + "\" not found.");
            }

            callback(viewClass);
        }

        /** @private */
        _getViewClass(viewName, callback) {
            if (viewName in this._viewClassHash) {
                callback(this._viewClassHash[viewName]);

                return;
            }

            this._getViewClassFunction(viewName, (viewClass) => {
                this._viewClassHash[viewName] = viewClass;

                callback(viewClass);
            });
        }
    }

    exports.Events = Events;
    exports.Factory = Factory;
    exports.View = View;
    exports.fragment = fragment;
    exports.h = h;
    exports.patch = patch;
    exports.toVNode = toVNode;

}));

Espo.loader.setContextId(null);
