(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // node_modules/base64-js/index.js
  var require_base64_js = __commonJS({
    "node_modules/base64-js/index.js"(exports) {
      "use strict";
      exports.byteLength = byteLength;
      exports.toByteArray = toByteArray;
      exports.fromByteArray = fromByteArray;
      var lookup = [];
      var revLookup = [];
      var Arr = typeof Uint8Array !== "undefined" ? Uint8Array : Array;
      var code = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
      for (i = 0, len = code.length; i < len; ++i) {
        lookup[i] = code[i];
        revLookup[code.charCodeAt(i)] = i;
      }
      var i;
      var len;
      revLookup["-".charCodeAt(0)] = 62;
      revLookup["_".charCodeAt(0)] = 63;
      function getLens(b64) {
        var len2 = b64.length;
        if (len2 % 4 > 0) {
          throw new Error("Invalid string. Length must be a multiple of 4");
        }
        var validLen = b64.indexOf("=");
        if (validLen === -1) validLen = len2;
        var placeHoldersLen = validLen === len2 ? 0 : 4 - validLen % 4;
        return [validLen, placeHoldersLen];
      }
      function byteLength(b64) {
        var lens = getLens(b64);
        var validLen = lens[0];
        var placeHoldersLen = lens[1];
        return (validLen + placeHoldersLen) * 3 / 4 - placeHoldersLen;
      }
      function _byteLength(b64, validLen, placeHoldersLen) {
        return (validLen + placeHoldersLen) * 3 / 4 - placeHoldersLen;
      }
      function toByteArray(b64) {
        var tmp;
        var lens = getLens(b64);
        var validLen = lens[0];
        var placeHoldersLen = lens[1];
        var arr = new Arr(_byteLength(b64, validLen, placeHoldersLen));
        var curByte = 0;
        var len2 = placeHoldersLen > 0 ? validLen - 4 : validLen;
        var i2;
        for (i2 = 0; i2 < len2; i2 += 4) {
          tmp = revLookup[b64.charCodeAt(i2)] << 18 | revLookup[b64.charCodeAt(i2 + 1)] << 12 | revLookup[b64.charCodeAt(i2 + 2)] << 6 | revLookup[b64.charCodeAt(i2 + 3)];
          arr[curByte++] = tmp >> 16 & 255;
          arr[curByte++] = tmp >> 8 & 255;
          arr[curByte++] = tmp & 255;
        }
        if (placeHoldersLen === 2) {
          tmp = revLookup[b64.charCodeAt(i2)] << 2 | revLookup[b64.charCodeAt(i2 + 1)] >> 4;
          arr[curByte++] = tmp & 255;
        }
        if (placeHoldersLen === 1) {
          tmp = revLookup[b64.charCodeAt(i2)] << 10 | revLookup[b64.charCodeAt(i2 + 1)] << 4 | revLookup[b64.charCodeAt(i2 + 2)] >> 2;
          arr[curByte++] = tmp >> 8 & 255;
          arr[curByte++] = tmp & 255;
        }
        return arr;
      }
      function tripletToBase64(num2) {
        return lookup[num2 >> 18 & 63] + lookup[num2 >> 12 & 63] + lookup[num2 >> 6 & 63] + lookup[num2 & 63];
      }
      function encodeChunk(uint8, start, end) {
        var tmp;
        var output = [];
        for (var i2 = start; i2 < end; i2 += 3) {
          tmp = (uint8[i2] << 16 & 16711680) + (uint8[i2 + 1] << 8 & 65280) + (uint8[i2 + 2] & 255);
          output.push(tripletToBase64(tmp));
        }
        return output.join("");
      }
      function fromByteArray(uint8) {
        var tmp;
        var len2 = uint8.length;
        var extraBytes = len2 % 3;
        var parts = [];
        var maxChunkLength = 16383;
        for (var i2 = 0, len22 = len2 - extraBytes; i2 < len22; i2 += maxChunkLength) {
          parts.push(encodeChunk(uint8, i2, i2 + maxChunkLength > len22 ? len22 : i2 + maxChunkLength));
        }
        if (extraBytes === 1) {
          tmp = uint8[len2 - 1];
          parts.push(
            lookup[tmp >> 2] + lookup[tmp << 4 & 63] + "=="
          );
        } else if (extraBytes === 2) {
          tmp = (uint8[len2 - 2] << 8) + uint8[len2 - 1];
          parts.push(
            lookup[tmp >> 10] + lookup[tmp >> 4 & 63] + lookup[tmp << 2 & 63] + "="
          );
        }
        return parts.join("");
      }
    }
  });

  // node_modules/ieee754/index.js
  var require_ieee754 = __commonJS({
    "node_modules/ieee754/index.js"(exports) {
      exports.read = function(buffer, offset, isLE, mLen, nBytes) {
        var e, m;
        var eLen = nBytes * 8 - mLen - 1;
        var eMax = (1 << eLen) - 1;
        var eBias = eMax >> 1;
        var nBits = -7;
        var i = isLE ? nBytes - 1 : 0;
        var d = isLE ? -1 : 1;
        var s = buffer[offset + i];
        i += d;
        e = s & (1 << -nBits) - 1;
        s >>= -nBits;
        nBits += eLen;
        for (; nBits > 0; e = e * 256 + buffer[offset + i], i += d, nBits -= 8) {
        }
        m = e & (1 << -nBits) - 1;
        e >>= -nBits;
        nBits += mLen;
        for (; nBits > 0; m = m * 256 + buffer[offset + i], i += d, nBits -= 8) {
        }
        if (e === 0) {
          e = 1 - eBias;
        } else if (e === eMax) {
          return m ? NaN : (s ? -1 : 1) * Infinity;
        } else {
          m = m + Math.pow(2, mLen);
          e = e - eBias;
        }
        return (s ? -1 : 1) * m * Math.pow(2, e - mLen);
      };
      exports.write = function(buffer, value, offset, isLE, mLen, nBytes) {
        var e, m, c;
        var eLen = nBytes * 8 - mLen - 1;
        var eMax = (1 << eLen) - 1;
        var eBias = eMax >> 1;
        var rt = mLen === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0;
        var i = isLE ? 0 : nBytes - 1;
        var d = isLE ? 1 : -1;
        var s = value < 0 || value === 0 && 1 / value < 0 ? 1 : 0;
        value = Math.abs(value);
        if (isNaN(value) || value === Infinity) {
          m = isNaN(value) ? 1 : 0;
          e = eMax;
        } else {
          e = Math.floor(Math.log(value) / Math.LN2);
          if (value * (c = Math.pow(2, -e)) < 1) {
            e--;
            c *= 2;
          }
          if (e + eBias >= 1) {
            value += rt / c;
          } else {
            value += rt * Math.pow(2, 1 - eBias);
          }
          if (value * c >= 2) {
            e++;
            c /= 2;
          }
          if (e + eBias >= eMax) {
            m = 0;
            e = eMax;
          } else if (e + eBias >= 1) {
            m = (value * c - 1) * Math.pow(2, mLen);
            e = e + eBias;
          } else {
            m = value * Math.pow(2, eBias - 1) * Math.pow(2, mLen);
            e = 0;
          }
        }
        for (; mLen >= 8; buffer[offset + i] = m & 255, i += d, m /= 256, mLen -= 8) {
        }
        e = e << mLen | m;
        eLen += mLen;
        for (; eLen > 0; buffer[offset + i] = e & 255, i += d, e /= 256, eLen -= 8) {
        }
        buffer[offset + i - d] |= s * 128;
      };
    }
  });

  // node_modules/buffer/index.js
  var require_buffer = __commonJS({
    "node_modules/buffer/index.js"(exports) {
      "use strict";
      var base64 = require_base64_js();
      var ieee754 = require_ieee754();
      var customInspectSymbol = typeof Symbol === "function" && typeof Symbol["for"] === "function" ? Symbol["for"]("nodejs.util.inspect.custom") : null;
      exports.Buffer = Buffer3;
      exports.SlowBuffer = SlowBuffer;
      exports.INSPECT_MAX_BYTES = 50;
      var K_MAX_LENGTH = 2147483647;
      exports.kMaxLength = K_MAX_LENGTH;
      Buffer3.TYPED_ARRAY_SUPPORT = typedArraySupport();
      if (!Buffer3.TYPED_ARRAY_SUPPORT && typeof console !== "undefined" && typeof console.error === "function") {
        console.error(
          "This browser lacks typed array (Uint8Array) support which is required by `buffer` v5.x. Use `buffer` v4.x if you require old browser support."
        );
      }
      function typedArraySupport() {
        try {
          const arr = new Uint8Array(1);
          const proto = { foo: function() {
            return 42;
          } };
          Object.setPrototypeOf(proto, Uint8Array.prototype);
          Object.setPrototypeOf(arr, proto);
          return arr.foo() === 42;
        } catch (e) {
          return false;
        }
      }
      Object.defineProperty(Buffer3.prototype, "parent", {
        enumerable: true,
        get: function() {
          if (!Buffer3.isBuffer(this)) return void 0;
          return this.buffer;
        }
      });
      Object.defineProperty(Buffer3.prototype, "offset", {
        enumerable: true,
        get: function() {
          if (!Buffer3.isBuffer(this)) return void 0;
          return this.byteOffset;
        }
      });
      function createBuffer(length) {
        if (length > K_MAX_LENGTH) {
          throw new RangeError('The value "' + length + '" is invalid for option "size"');
        }
        const buf = new Uint8Array(length);
        Object.setPrototypeOf(buf, Buffer3.prototype);
        return buf;
      }
      function Buffer3(arg, encodingOrOffset, length) {
        if (typeof arg === "number") {
          if (typeof encodingOrOffset === "string") {
            throw new TypeError(
              'The "string" argument must be of type string. Received type number'
            );
          }
          return allocUnsafe(arg);
        }
        return from(arg, encodingOrOffset, length);
      }
      Buffer3.poolSize = 8192;
      function from(value, encodingOrOffset, length) {
        if (typeof value === "string") {
          return fromString(value, encodingOrOffset);
        }
        if (ArrayBuffer.isView(value)) {
          return fromArrayView(value);
        }
        if (value == null) {
          throw new TypeError(
            "The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof value
          );
        }
        if (isInstance(value, ArrayBuffer) || value && isInstance(value.buffer, ArrayBuffer)) {
          return fromArrayBuffer(value, encodingOrOffset, length);
        }
        if (typeof SharedArrayBuffer !== "undefined" && (isInstance(value, SharedArrayBuffer) || value && isInstance(value.buffer, SharedArrayBuffer))) {
          return fromArrayBuffer(value, encodingOrOffset, length);
        }
        if (typeof value === "number") {
          throw new TypeError(
            'The "value" argument must not be of type number. Received type number'
          );
        }
        const valueOf = value.valueOf && value.valueOf();
        if (valueOf != null && valueOf !== value) {
          return Buffer3.from(valueOf, encodingOrOffset, length);
        }
        const b = fromObject(value);
        if (b) return b;
        if (typeof Symbol !== "undefined" && Symbol.toPrimitive != null && typeof value[Symbol.toPrimitive] === "function") {
          return Buffer3.from(value[Symbol.toPrimitive]("string"), encodingOrOffset, length);
        }
        throw new TypeError(
          "The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof value
        );
      }
      Buffer3.from = function(value, encodingOrOffset, length) {
        return from(value, encodingOrOffset, length);
      };
      Object.setPrototypeOf(Buffer3.prototype, Uint8Array.prototype);
      Object.setPrototypeOf(Buffer3, Uint8Array);
      function assertSize(size) {
        if (typeof size !== "number") {
          throw new TypeError('"size" argument must be of type number');
        } else if (size < 0) {
          throw new RangeError('The value "' + size + '" is invalid for option "size"');
        }
      }
      function alloc(size, fill, encoding) {
        assertSize(size);
        if (size <= 0) {
          return createBuffer(size);
        }
        if (fill !== void 0) {
          return typeof encoding === "string" ? createBuffer(size).fill(fill, encoding) : createBuffer(size).fill(fill);
        }
        return createBuffer(size);
      }
      Buffer3.alloc = function(size, fill, encoding) {
        return alloc(size, fill, encoding);
      };
      function allocUnsafe(size) {
        assertSize(size);
        return createBuffer(size < 0 ? 0 : checked(size) | 0);
      }
      Buffer3.allocUnsafe = function(size) {
        return allocUnsafe(size);
      };
      Buffer3.allocUnsafeSlow = function(size) {
        return allocUnsafe(size);
      };
      function fromString(string, encoding) {
        if (typeof encoding !== "string" || encoding === "") {
          encoding = "utf8";
        }
        if (!Buffer3.isEncoding(encoding)) {
          throw new TypeError("Unknown encoding: " + encoding);
        }
        const length = byteLength(string, encoding) | 0;
        let buf = createBuffer(length);
        const actual = buf.write(string, encoding);
        if (actual !== length) {
          buf = buf.slice(0, actual);
        }
        return buf;
      }
      function fromArrayLike(array) {
        const length = array.length < 0 ? 0 : checked(array.length) | 0;
        const buf = createBuffer(length);
        for (let i = 0; i < length; i += 1) {
          buf[i] = array[i] & 255;
        }
        return buf;
      }
      function fromArrayView(arrayView) {
        if (isInstance(arrayView, Uint8Array)) {
          const copy = new Uint8Array(arrayView);
          return fromArrayBuffer(copy.buffer, copy.byteOffset, copy.byteLength);
        }
        return fromArrayLike(arrayView);
      }
      function fromArrayBuffer(array, byteOffset, length) {
        if (byteOffset < 0 || array.byteLength < byteOffset) {
          throw new RangeError('"offset" is outside of buffer bounds');
        }
        if (array.byteLength < byteOffset + (length || 0)) {
          throw new RangeError('"length" is outside of buffer bounds');
        }
        let buf;
        if (byteOffset === void 0 && length === void 0) {
          buf = new Uint8Array(array);
        } else if (length === void 0) {
          buf = new Uint8Array(array, byteOffset);
        } else {
          buf = new Uint8Array(array, byteOffset, length);
        }
        Object.setPrototypeOf(buf, Buffer3.prototype);
        return buf;
      }
      function fromObject(obj) {
        if (Buffer3.isBuffer(obj)) {
          const len = checked(obj.length) | 0;
          const buf = createBuffer(len);
          if (buf.length === 0) {
            return buf;
          }
          obj.copy(buf, 0, 0, len);
          return buf;
        }
        if (obj.length !== void 0) {
          if (typeof obj.length !== "number" || numberIsNaN(obj.length)) {
            return createBuffer(0);
          }
          return fromArrayLike(obj);
        }
        if (obj.type === "Buffer" && Array.isArray(obj.data)) {
          return fromArrayLike(obj.data);
        }
      }
      function checked(length) {
        if (length >= K_MAX_LENGTH) {
          throw new RangeError("Attempt to allocate Buffer larger than maximum size: 0x" + K_MAX_LENGTH.toString(16) + " bytes");
        }
        return length | 0;
      }
      function SlowBuffer(length) {
        if (+length != length) {
          length = 0;
        }
        return Buffer3.alloc(+length);
      }
      Buffer3.isBuffer = function isBuffer(b) {
        return b != null && b._isBuffer === true && b !== Buffer3.prototype;
      };
      Buffer3.compare = function compare(a, b) {
        if (isInstance(a, Uint8Array)) a = Buffer3.from(a, a.offset, a.byteLength);
        if (isInstance(b, Uint8Array)) b = Buffer3.from(b, b.offset, b.byteLength);
        if (!Buffer3.isBuffer(a) || !Buffer3.isBuffer(b)) {
          throw new TypeError(
            'The "buf1", "buf2" arguments must be one of type Buffer or Uint8Array'
          );
        }
        if (a === b) return 0;
        let x = a.length;
        let y = b.length;
        for (let i = 0, len = Math.min(x, y); i < len; ++i) {
          if (a[i] !== b[i]) {
            x = a[i];
            y = b[i];
            break;
          }
        }
        if (x < y) return -1;
        if (y < x) return 1;
        return 0;
      };
      Buffer3.isEncoding = function isEncoding(encoding) {
        switch (String(encoding).toLowerCase()) {
          case "hex":
          case "utf8":
          case "utf-8":
          case "ascii":
          case "latin1":
          case "binary":
          case "base64":
          case "ucs2":
          case "ucs-2":
          case "utf16le":
          case "utf-16le":
            return true;
          default:
            return false;
        }
      };
      Buffer3.concat = function concat(list, length) {
        if (!Array.isArray(list)) {
          throw new TypeError('"list" argument must be an Array of Buffers');
        }
        if (list.length === 0) {
          return Buffer3.alloc(0);
        }
        let i;
        if (length === void 0) {
          length = 0;
          for (i = 0; i < list.length; ++i) {
            length += list[i].length;
          }
        }
        const buffer = Buffer3.allocUnsafe(length);
        let pos = 0;
        for (i = 0; i < list.length; ++i) {
          let buf = list[i];
          if (isInstance(buf, Uint8Array)) {
            if (pos + buf.length > buffer.length) {
              if (!Buffer3.isBuffer(buf)) buf = Buffer3.from(buf);
              buf.copy(buffer, pos);
            } else {
              Uint8Array.prototype.set.call(
                buffer,
                buf,
                pos
              );
            }
          } else if (!Buffer3.isBuffer(buf)) {
            throw new TypeError('"list" argument must be an Array of Buffers');
          } else {
            buf.copy(buffer, pos);
          }
          pos += buf.length;
        }
        return buffer;
      };
      function byteLength(string, encoding) {
        if (Buffer3.isBuffer(string)) {
          return string.length;
        }
        if (ArrayBuffer.isView(string) || isInstance(string, ArrayBuffer)) {
          return string.byteLength;
        }
        if (typeof string !== "string") {
          throw new TypeError(
            'The "string" argument must be one of type string, Buffer, or ArrayBuffer. Received type ' + typeof string
          );
        }
        const len = string.length;
        const mustMatch = arguments.length > 2 && arguments[2] === true;
        if (!mustMatch && len === 0) return 0;
        let loweredCase = false;
        for (; ; ) {
          switch (encoding) {
            case "ascii":
            case "latin1":
            case "binary":
              return len;
            case "utf8":
            case "utf-8":
              return utf8ToBytes(string).length;
            case "ucs2":
            case "ucs-2":
            case "utf16le":
            case "utf-16le":
              return len * 2;
            case "hex":
              return len >>> 1;
            case "base64":
              return base64ToBytes(string).length;
            default:
              if (loweredCase) {
                return mustMatch ? -1 : utf8ToBytes(string).length;
              }
              encoding = ("" + encoding).toLowerCase();
              loweredCase = true;
          }
        }
      }
      Buffer3.byteLength = byteLength;
      function slowToString(encoding, start, end) {
        let loweredCase = false;
        if (start === void 0 || start < 0) {
          start = 0;
        }
        if (start > this.length) {
          return "";
        }
        if (end === void 0 || end > this.length) {
          end = this.length;
        }
        if (end <= 0) {
          return "";
        }
        end >>>= 0;
        start >>>= 0;
        if (end <= start) {
          return "";
        }
        if (!encoding) encoding = "utf8";
        while (true) {
          switch (encoding) {
            case "hex":
              return hexSlice(this, start, end);
            case "utf8":
            case "utf-8":
              return utf8Slice(this, start, end);
            case "ascii":
              return asciiSlice(this, start, end);
            case "latin1":
            case "binary":
              return latin1Slice(this, start, end);
            case "base64":
              return base64Slice(this, start, end);
            case "ucs2":
            case "ucs-2":
            case "utf16le":
            case "utf-16le":
              return utf16leSlice(this, start, end);
            default:
              if (loweredCase) throw new TypeError("Unknown encoding: " + encoding);
              encoding = (encoding + "").toLowerCase();
              loweredCase = true;
          }
        }
      }
      Buffer3.prototype._isBuffer = true;
      function swap(b, n, m) {
        const i = b[n];
        b[n] = b[m];
        b[m] = i;
      }
      Buffer3.prototype.swap16 = function swap16() {
        const len = this.length;
        if (len % 2 !== 0) {
          throw new RangeError("Buffer size must be a multiple of 16-bits");
        }
        for (let i = 0; i < len; i += 2) {
          swap(this, i, i + 1);
        }
        return this;
      };
      Buffer3.prototype.swap32 = function swap32() {
        const len = this.length;
        if (len % 4 !== 0) {
          throw new RangeError("Buffer size must be a multiple of 32-bits");
        }
        for (let i = 0; i < len; i += 4) {
          swap(this, i, i + 3);
          swap(this, i + 1, i + 2);
        }
        return this;
      };
      Buffer3.prototype.swap64 = function swap64() {
        const len = this.length;
        if (len % 8 !== 0) {
          throw new RangeError("Buffer size must be a multiple of 64-bits");
        }
        for (let i = 0; i < len; i += 8) {
          swap(this, i, i + 7);
          swap(this, i + 1, i + 6);
          swap(this, i + 2, i + 5);
          swap(this, i + 3, i + 4);
        }
        return this;
      };
      Buffer3.prototype.toString = function toString() {
        const length = this.length;
        if (length === 0) return "";
        if (arguments.length === 0) return utf8Slice(this, 0, length);
        return slowToString.apply(this, arguments);
      };
      Buffer3.prototype.toLocaleString = Buffer3.prototype.toString;
      Buffer3.prototype.equals = function equals(b) {
        if (!Buffer3.isBuffer(b)) throw new TypeError("Argument must be a Buffer");
        if (this === b) return true;
        return Buffer3.compare(this, b) === 0;
      };
      Buffer3.prototype.inspect = function inspect() {
        let str = "";
        const max = exports.INSPECT_MAX_BYTES;
        str = this.toString("hex", 0, max).replace(/(.{2})/g, "$1 ").trim();
        if (this.length > max) str += " ... ";
        return "<Buffer " + str + ">";
      };
      if (customInspectSymbol) {
        Buffer3.prototype[customInspectSymbol] = Buffer3.prototype.inspect;
      }
      Buffer3.prototype.compare = function compare(target, start, end, thisStart, thisEnd) {
        if (isInstance(target, Uint8Array)) {
          target = Buffer3.from(target, target.offset, target.byteLength);
        }
        if (!Buffer3.isBuffer(target)) {
          throw new TypeError(
            'The "target" argument must be one of type Buffer or Uint8Array. Received type ' + typeof target
          );
        }
        if (start === void 0) {
          start = 0;
        }
        if (end === void 0) {
          end = target ? target.length : 0;
        }
        if (thisStart === void 0) {
          thisStart = 0;
        }
        if (thisEnd === void 0) {
          thisEnd = this.length;
        }
        if (start < 0 || end > target.length || thisStart < 0 || thisEnd > this.length) {
          throw new RangeError("out of range index");
        }
        if (thisStart >= thisEnd && start >= end) {
          return 0;
        }
        if (thisStart >= thisEnd) {
          return -1;
        }
        if (start >= end) {
          return 1;
        }
        start >>>= 0;
        end >>>= 0;
        thisStart >>>= 0;
        thisEnd >>>= 0;
        if (this === target) return 0;
        let x = thisEnd - thisStart;
        let y = end - start;
        const len = Math.min(x, y);
        const thisCopy = this.slice(thisStart, thisEnd);
        const targetCopy = target.slice(start, end);
        for (let i = 0; i < len; ++i) {
          if (thisCopy[i] !== targetCopy[i]) {
            x = thisCopy[i];
            y = targetCopy[i];
            break;
          }
        }
        if (x < y) return -1;
        if (y < x) return 1;
        return 0;
      };
      function bidirectionalIndexOf(buffer, val2, byteOffset, encoding, dir) {
        if (buffer.length === 0) return -1;
        if (typeof byteOffset === "string") {
          encoding = byteOffset;
          byteOffset = 0;
        } else if (byteOffset > 2147483647) {
          byteOffset = 2147483647;
        } else if (byteOffset < -2147483648) {
          byteOffset = -2147483648;
        }
        byteOffset = +byteOffset;
        if (numberIsNaN(byteOffset)) {
          byteOffset = dir ? 0 : buffer.length - 1;
        }
        if (byteOffset < 0) byteOffset = buffer.length + byteOffset;
        if (byteOffset >= buffer.length) {
          if (dir) return -1;
          else byteOffset = buffer.length - 1;
        } else if (byteOffset < 0) {
          if (dir) byteOffset = 0;
          else return -1;
        }
        if (typeof val2 === "string") {
          val2 = Buffer3.from(val2, encoding);
        }
        if (Buffer3.isBuffer(val2)) {
          if (val2.length === 0) {
            return -1;
          }
          return arrayIndexOf(buffer, val2, byteOffset, encoding, dir);
        } else if (typeof val2 === "number") {
          val2 = val2 & 255;
          if (typeof Uint8Array.prototype.indexOf === "function") {
            if (dir) {
              return Uint8Array.prototype.indexOf.call(buffer, val2, byteOffset);
            } else {
              return Uint8Array.prototype.lastIndexOf.call(buffer, val2, byteOffset);
            }
          }
          return arrayIndexOf(buffer, [val2], byteOffset, encoding, dir);
        }
        throw new TypeError("val must be string, number or Buffer");
      }
      function arrayIndexOf(arr, val2, byteOffset, encoding, dir) {
        let indexSize = 1;
        let arrLength = arr.length;
        let valLength = val2.length;
        if (encoding !== void 0) {
          encoding = String(encoding).toLowerCase();
          if (encoding === "ucs2" || encoding === "ucs-2" || encoding === "utf16le" || encoding === "utf-16le") {
            if (arr.length < 2 || val2.length < 2) {
              return -1;
            }
            indexSize = 2;
            arrLength /= 2;
            valLength /= 2;
            byteOffset /= 2;
          }
        }
        function read(buf, i2) {
          if (indexSize === 1) {
            return buf[i2];
          } else {
            return buf.readUInt16BE(i2 * indexSize);
          }
        }
        let i;
        if (dir) {
          let foundIndex = -1;
          for (i = byteOffset; i < arrLength; i++) {
            if (read(arr, i) === read(val2, foundIndex === -1 ? 0 : i - foundIndex)) {
              if (foundIndex === -1) foundIndex = i;
              if (i - foundIndex + 1 === valLength) return foundIndex * indexSize;
            } else {
              if (foundIndex !== -1) i -= i - foundIndex;
              foundIndex = -1;
            }
          }
        } else {
          if (byteOffset + valLength > arrLength) byteOffset = arrLength - valLength;
          for (i = byteOffset; i >= 0; i--) {
            let found = true;
            for (let j = 0; j < valLength; j++) {
              if (read(arr, i + j) !== read(val2, j)) {
                found = false;
                break;
              }
            }
            if (found) return i;
          }
        }
        return -1;
      }
      Buffer3.prototype.includes = function includes(val2, byteOffset, encoding) {
        return this.indexOf(val2, byteOffset, encoding) !== -1;
      };
      Buffer3.prototype.indexOf = function indexOf(val2, byteOffset, encoding) {
        return bidirectionalIndexOf(this, val2, byteOffset, encoding, true);
      };
      Buffer3.prototype.lastIndexOf = function lastIndexOf(val2, byteOffset, encoding) {
        return bidirectionalIndexOf(this, val2, byteOffset, encoding, false);
      };
      function hexWrite(buf, string, offset, length) {
        offset = Number(offset) || 0;
        const remaining = buf.length - offset;
        if (!length) {
          length = remaining;
        } else {
          length = Number(length);
          if (length > remaining) {
            length = remaining;
          }
        }
        const strLen = string.length;
        if (length > strLen / 2) {
          length = strLen / 2;
        }
        let i;
        for (i = 0; i < length; ++i) {
          const parsed = parseInt(string.substr(i * 2, 2), 16);
          if (numberIsNaN(parsed)) return i;
          buf[offset + i] = parsed;
        }
        return i;
      }
      function utf8Write(buf, string, offset, length) {
        return blitBuffer(utf8ToBytes(string, buf.length - offset), buf, offset, length);
      }
      function asciiWrite(buf, string, offset, length) {
        return blitBuffer(asciiToBytes(string), buf, offset, length);
      }
      function base64Write(buf, string, offset, length) {
        return blitBuffer(base64ToBytes(string), buf, offset, length);
      }
      function ucs2Write(buf, string, offset, length) {
        return blitBuffer(utf16leToBytes(string, buf.length - offset), buf, offset, length);
      }
      Buffer3.prototype.write = function write(string, offset, length, encoding) {
        if (offset === void 0) {
          encoding = "utf8";
          length = this.length;
          offset = 0;
        } else if (length === void 0 && typeof offset === "string") {
          encoding = offset;
          length = this.length;
          offset = 0;
        } else if (isFinite(offset)) {
          offset = offset >>> 0;
          if (isFinite(length)) {
            length = length >>> 0;
            if (encoding === void 0) encoding = "utf8";
          } else {
            encoding = length;
            length = void 0;
          }
        } else {
          throw new Error(
            "Buffer.write(string, encoding, offset[, length]) is no longer supported"
          );
        }
        const remaining = this.length - offset;
        if (length === void 0 || length > remaining) length = remaining;
        if (string.length > 0 && (length < 0 || offset < 0) || offset > this.length) {
          throw new RangeError("Attempt to write outside buffer bounds");
        }
        if (!encoding) encoding = "utf8";
        let loweredCase = false;
        for (; ; ) {
          switch (encoding) {
            case "hex":
              return hexWrite(this, string, offset, length);
            case "utf8":
            case "utf-8":
              return utf8Write(this, string, offset, length);
            case "ascii":
            case "latin1":
            case "binary":
              return asciiWrite(this, string, offset, length);
            case "base64":
              return base64Write(this, string, offset, length);
            case "ucs2":
            case "ucs-2":
            case "utf16le":
            case "utf-16le":
              return ucs2Write(this, string, offset, length);
            default:
              if (loweredCase) throw new TypeError("Unknown encoding: " + encoding);
              encoding = ("" + encoding).toLowerCase();
              loweredCase = true;
          }
        }
      };
      Buffer3.prototype.toJSON = function toJSON() {
        return {
          type: "Buffer",
          data: Array.prototype.slice.call(this._arr || this, 0)
        };
      };
      function base64Slice(buf, start, end) {
        if (start === 0 && end === buf.length) {
          return base64.fromByteArray(buf);
        } else {
          return base64.fromByteArray(buf.slice(start, end));
        }
      }
      function utf8Slice(buf, start, end) {
        end = Math.min(buf.length, end);
        const res = [];
        let i = start;
        while (i < end) {
          const firstByte = buf[i];
          let codePoint = null;
          let bytesPerSequence = firstByte > 239 ? 4 : firstByte > 223 ? 3 : firstByte > 191 ? 2 : 1;
          if (i + bytesPerSequence <= end) {
            let secondByte, thirdByte, fourthByte, tempCodePoint;
            switch (bytesPerSequence) {
              case 1:
                if (firstByte < 128) {
                  codePoint = firstByte;
                }
                break;
              case 2:
                secondByte = buf[i + 1];
                if ((secondByte & 192) === 128) {
                  tempCodePoint = (firstByte & 31) << 6 | secondByte & 63;
                  if (tempCodePoint > 127) {
                    codePoint = tempCodePoint;
                  }
                }
                break;
              case 3:
                secondByte = buf[i + 1];
                thirdByte = buf[i + 2];
                if ((secondByte & 192) === 128 && (thirdByte & 192) === 128) {
                  tempCodePoint = (firstByte & 15) << 12 | (secondByte & 63) << 6 | thirdByte & 63;
                  if (tempCodePoint > 2047 && (tempCodePoint < 55296 || tempCodePoint > 57343)) {
                    codePoint = tempCodePoint;
                  }
                }
                break;
              case 4:
                secondByte = buf[i + 1];
                thirdByte = buf[i + 2];
                fourthByte = buf[i + 3];
                if ((secondByte & 192) === 128 && (thirdByte & 192) === 128 && (fourthByte & 192) === 128) {
                  tempCodePoint = (firstByte & 15) << 18 | (secondByte & 63) << 12 | (thirdByte & 63) << 6 | fourthByte & 63;
                  if (tempCodePoint > 65535 && tempCodePoint < 1114112) {
                    codePoint = tempCodePoint;
                  }
                }
            }
          }
          if (codePoint === null) {
            codePoint = 65533;
            bytesPerSequence = 1;
          } else if (codePoint > 65535) {
            codePoint -= 65536;
            res.push(codePoint >>> 10 & 1023 | 55296);
            codePoint = 56320 | codePoint & 1023;
          }
          res.push(codePoint);
          i += bytesPerSequence;
        }
        return decodeCodePointsArray(res);
      }
      var MAX_ARGUMENTS_LENGTH = 4096;
      function decodeCodePointsArray(codePoints) {
        const len = codePoints.length;
        if (len <= MAX_ARGUMENTS_LENGTH) {
          return String.fromCharCode.apply(String, codePoints);
        }
        let res = "";
        let i = 0;
        while (i < len) {
          res += String.fromCharCode.apply(
            String,
            codePoints.slice(i, i += MAX_ARGUMENTS_LENGTH)
          );
        }
        return res;
      }
      function asciiSlice(buf, start, end) {
        let ret = "";
        end = Math.min(buf.length, end);
        for (let i = start; i < end; ++i) {
          ret += String.fromCharCode(buf[i] & 127);
        }
        return ret;
      }
      function latin1Slice(buf, start, end) {
        let ret = "";
        end = Math.min(buf.length, end);
        for (let i = start; i < end; ++i) {
          ret += String.fromCharCode(buf[i]);
        }
        return ret;
      }
      function hexSlice(buf, start, end) {
        const len = buf.length;
        if (!start || start < 0) start = 0;
        if (!end || end < 0 || end > len) end = len;
        let out = "";
        for (let i = start; i < end; ++i) {
          out += hexSliceLookupTable[buf[i]];
        }
        return out;
      }
      function utf16leSlice(buf, start, end) {
        const bytes = buf.slice(start, end);
        let res = "";
        for (let i = 0; i < bytes.length - 1; i += 2) {
          res += String.fromCharCode(bytes[i] + bytes[i + 1] * 256);
        }
        return res;
      }
      Buffer3.prototype.slice = function slice(start, end) {
        const len = this.length;
        start = ~~start;
        end = end === void 0 ? len : ~~end;
        if (start < 0) {
          start += len;
          if (start < 0) start = 0;
        } else if (start > len) {
          start = len;
        }
        if (end < 0) {
          end += len;
          if (end < 0) end = 0;
        } else if (end > len) {
          end = len;
        }
        if (end < start) end = start;
        const newBuf = this.subarray(start, end);
        Object.setPrototypeOf(newBuf, Buffer3.prototype);
        return newBuf;
      };
      function checkOffset(offset, ext, length) {
        if (offset % 1 !== 0 || offset < 0) throw new RangeError("offset is not uint");
        if (offset + ext > length) throw new RangeError("Trying to access beyond buffer length");
      }
      Buffer3.prototype.readUintLE = Buffer3.prototype.readUIntLE = function readUIntLE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) checkOffset(offset, byteLength2, this.length);
        let val2 = this[offset];
        let mul = 1;
        let i = 0;
        while (++i < byteLength2 && (mul *= 256)) {
          val2 += this[offset + i] * mul;
        }
        return val2;
      };
      Buffer3.prototype.readUintBE = Buffer3.prototype.readUIntBE = function readUIntBE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) {
          checkOffset(offset, byteLength2, this.length);
        }
        let val2 = this[offset + --byteLength2];
        let mul = 1;
        while (byteLength2 > 0 && (mul *= 256)) {
          val2 += this[offset + --byteLength2] * mul;
        }
        return val2;
      };
      Buffer3.prototype.readUint8 = Buffer3.prototype.readUInt8 = function readUInt8(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 1, this.length);
        return this[offset];
      };
      Buffer3.prototype.readUint16LE = Buffer3.prototype.readUInt16LE = function readUInt16LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        return this[offset] | this[offset + 1] << 8;
      };
      Buffer3.prototype.readUint16BE = Buffer3.prototype.readUInt16BE = function readUInt16BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        return this[offset] << 8 | this[offset + 1];
      };
      Buffer3.prototype.readUint32LE = Buffer3.prototype.readUInt32LE = function readUInt32LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return (this[offset] | this[offset + 1] << 8 | this[offset + 2] << 16) + this[offset + 3] * 16777216;
      };
      Buffer3.prototype.readUint32BE = Buffer3.prototype.readUInt32BE = function readUInt32BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return this[offset] * 16777216 + (this[offset + 1] << 16 | this[offset + 2] << 8 | this[offset + 3]);
      };
      Buffer3.prototype.readBigUInt64LE = defineBigIntMethod(function readBigUInt64LE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const lo = first + this[++offset] * 2 ** 8 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 24;
        const hi = this[++offset] + this[++offset] * 2 ** 8 + this[++offset] * 2 ** 16 + last * 2 ** 24;
        return BigInt(lo) + (BigInt(hi) << BigInt(32));
      });
      Buffer3.prototype.readBigUInt64BE = defineBigIntMethod(function readBigUInt64BE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const hi = first * 2 ** 24 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + this[++offset];
        const lo = this[++offset] * 2 ** 24 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + last;
        return (BigInt(hi) << BigInt(32)) + BigInt(lo);
      });
      Buffer3.prototype.readIntLE = function readIntLE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) checkOffset(offset, byteLength2, this.length);
        let val2 = this[offset];
        let mul = 1;
        let i = 0;
        while (++i < byteLength2 && (mul *= 256)) {
          val2 += this[offset + i] * mul;
        }
        mul *= 128;
        if (val2 >= mul) val2 -= Math.pow(2, 8 * byteLength2);
        return val2;
      };
      Buffer3.prototype.readIntBE = function readIntBE(offset, byteLength2, noAssert) {
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) checkOffset(offset, byteLength2, this.length);
        let i = byteLength2;
        let mul = 1;
        let val2 = this[offset + --i];
        while (i > 0 && (mul *= 256)) {
          val2 += this[offset + --i] * mul;
        }
        mul *= 128;
        if (val2 >= mul) val2 -= Math.pow(2, 8 * byteLength2);
        return val2;
      };
      Buffer3.prototype.readInt8 = function readInt8(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 1, this.length);
        if (!(this[offset] & 128)) return this[offset];
        return (255 - this[offset] + 1) * -1;
      };
      Buffer3.prototype.readInt16LE = function readInt16LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        const val2 = this[offset] | this[offset + 1] << 8;
        return val2 & 32768 ? val2 | 4294901760 : val2;
      };
      Buffer3.prototype.readInt16BE = function readInt16BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 2, this.length);
        const val2 = this[offset + 1] | this[offset] << 8;
        return val2 & 32768 ? val2 | 4294901760 : val2;
      };
      Buffer3.prototype.readInt32LE = function readInt32LE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return this[offset] | this[offset + 1] << 8 | this[offset + 2] << 16 | this[offset + 3] << 24;
      };
      Buffer3.prototype.readInt32BE = function readInt32BE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return this[offset] << 24 | this[offset + 1] << 16 | this[offset + 2] << 8 | this[offset + 3];
      };
      Buffer3.prototype.readBigInt64LE = defineBigIntMethod(function readBigInt64LE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const val2 = this[offset + 4] + this[offset + 5] * 2 ** 8 + this[offset + 6] * 2 ** 16 + (last << 24);
        return (BigInt(val2) << BigInt(32)) + BigInt(first + this[++offset] * 2 ** 8 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 24);
      });
      Buffer3.prototype.readBigInt64BE = defineBigIntMethod(function readBigInt64BE(offset) {
        offset = offset >>> 0;
        validateNumber(offset, "offset");
        const first = this[offset];
        const last = this[offset + 7];
        if (first === void 0 || last === void 0) {
          boundsError(offset, this.length - 8);
        }
        const val2 = (first << 24) + // Overflow
        this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + this[++offset];
        return (BigInt(val2) << BigInt(32)) + BigInt(this[++offset] * 2 ** 24 + this[++offset] * 2 ** 16 + this[++offset] * 2 ** 8 + last);
      });
      Buffer3.prototype.readFloatLE = function readFloatLE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return ieee754.read(this, offset, true, 23, 4);
      };
      Buffer3.prototype.readFloatBE = function readFloatBE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 4, this.length);
        return ieee754.read(this, offset, false, 23, 4);
      };
      Buffer3.prototype.readDoubleLE = function readDoubleLE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 8, this.length);
        return ieee754.read(this, offset, true, 52, 8);
      };
      Buffer3.prototype.readDoubleBE = function readDoubleBE(offset, noAssert) {
        offset = offset >>> 0;
        if (!noAssert) checkOffset(offset, 8, this.length);
        return ieee754.read(this, offset, false, 52, 8);
      };
      function checkInt(buf, value, offset, ext, max, min) {
        if (!Buffer3.isBuffer(buf)) throw new TypeError('"buffer" argument must be a Buffer instance');
        if (value > max || value < min) throw new RangeError('"value" argument is out of bounds');
        if (offset + ext > buf.length) throw new RangeError("Index out of range");
      }
      Buffer3.prototype.writeUintLE = Buffer3.prototype.writeUIntLE = function writeUIntLE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) {
          const maxBytes = Math.pow(2, 8 * byteLength2) - 1;
          checkInt(this, value, offset, byteLength2, maxBytes, 0);
        }
        let mul = 1;
        let i = 0;
        this[offset] = value & 255;
        while (++i < byteLength2 && (mul *= 256)) {
          this[offset + i] = value / mul & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeUintBE = Buffer3.prototype.writeUIntBE = function writeUIntBE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        byteLength2 = byteLength2 >>> 0;
        if (!noAssert) {
          const maxBytes = Math.pow(2, 8 * byteLength2) - 1;
          checkInt(this, value, offset, byteLength2, maxBytes, 0);
        }
        let i = byteLength2 - 1;
        let mul = 1;
        this[offset + i] = value & 255;
        while (--i >= 0 && (mul *= 256)) {
          this[offset + i] = value / mul & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeUint8 = Buffer3.prototype.writeUInt8 = function writeUInt8(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 1, 255, 0);
        this[offset] = value & 255;
        return offset + 1;
      };
      Buffer3.prototype.writeUint16LE = Buffer3.prototype.writeUInt16LE = function writeUInt16LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 65535, 0);
        this[offset] = value & 255;
        this[offset + 1] = value >>> 8;
        return offset + 2;
      };
      Buffer3.prototype.writeUint16BE = Buffer3.prototype.writeUInt16BE = function writeUInt16BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 65535, 0);
        this[offset] = value >>> 8;
        this[offset + 1] = value & 255;
        return offset + 2;
      };
      Buffer3.prototype.writeUint32LE = Buffer3.prototype.writeUInt32LE = function writeUInt32LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 4294967295, 0);
        this[offset + 3] = value >>> 24;
        this[offset + 2] = value >>> 16;
        this[offset + 1] = value >>> 8;
        this[offset] = value & 255;
        return offset + 4;
      };
      Buffer3.prototype.writeUint32BE = Buffer3.prototype.writeUInt32BE = function writeUInt32BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 4294967295, 0);
        this[offset] = value >>> 24;
        this[offset + 1] = value >>> 16;
        this[offset + 2] = value >>> 8;
        this[offset + 3] = value & 255;
        return offset + 4;
      };
      function wrtBigUInt64LE(buf, value, offset, min, max) {
        checkIntBI(value, min, max, buf, offset, 7);
        let lo = Number(value & BigInt(4294967295));
        buf[offset++] = lo;
        lo = lo >> 8;
        buf[offset++] = lo;
        lo = lo >> 8;
        buf[offset++] = lo;
        lo = lo >> 8;
        buf[offset++] = lo;
        let hi = Number(value >> BigInt(32) & BigInt(4294967295));
        buf[offset++] = hi;
        hi = hi >> 8;
        buf[offset++] = hi;
        hi = hi >> 8;
        buf[offset++] = hi;
        hi = hi >> 8;
        buf[offset++] = hi;
        return offset;
      }
      function wrtBigUInt64BE(buf, value, offset, min, max) {
        checkIntBI(value, min, max, buf, offset, 7);
        let lo = Number(value & BigInt(4294967295));
        buf[offset + 7] = lo;
        lo = lo >> 8;
        buf[offset + 6] = lo;
        lo = lo >> 8;
        buf[offset + 5] = lo;
        lo = lo >> 8;
        buf[offset + 4] = lo;
        let hi = Number(value >> BigInt(32) & BigInt(4294967295));
        buf[offset + 3] = hi;
        hi = hi >> 8;
        buf[offset + 2] = hi;
        hi = hi >> 8;
        buf[offset + 1] = hi;
        hi = hi >> 8;
        buf[offset] = hi;
        return offset + 8;
      }
      Buffer3.prototype.writeBigUInt64LE = defineBigIntMethod(function writeBigUInt64LE(value, offset = 0) {
        return wrtBigUInt64LE(this, value, offset, BigInt(0), BigInt("0xffffffffffffffff"));
      });
      Buffer3.prototype.writeBigUInt64BE = defineBigIntMethod(function writeBigUInt64BE(value, offset = 0) {
        return wrtBigUInt64BE(this, value, offset, BigInt(0), BigInt("0xffffffffffffffff"));
      });
      Buffer3.prototype.writeIntLE = function writeIntLE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          const limit = Math.pow(2, 8 * byteLength2 - 1);
          checkInt(this, value, offset, byteLength2, limit - 1, -limit);
        }
        let i = 0;
        let mul = 1;
        let sub = 0;
        this[offset] = value & 255;
        while (++i < byteLength2 && (mul *= 256)) {
          if (value < 0 && sub === 0 && this[offset + i - 1] !== 0) {
            sub = 1;
          }
          this[offset + i] = (value / mul >> 0) - sub & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeIntBE = function writeIntBE(value, offset, byteLength2, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          const limit = Math.pow(2, 8 * byteLength2 - 1);
          checkInt(this, value, offset, byteLength2, limit - 1, -limit);
        }
        let i = byteLength2 - 1;
        let mul = 1;
        let sub = 0;
        this[offset + i] = value & 255;
        while (--i >= 0 && (mul *= 256)) {
          if (value < 0 && sub === 0 && this[offset + i + 1] !== 0) {
            sub = 1;
          }
          this[offset + i] = (value / mul >> 0) - sub & 255;
        }
        return offset + byteLength2;
      };
      Buffer3.prototype.writeInt8 = function writeInt8(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 1, 127, -128);
        if (value < 0) value = 255 + value + 1;
        this[offset] = value & 255;
        return offset + 1;
      };
      Buffer3.prototype.writeInt16LE = function writeInt16LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 32767, -32768);
        this[offset] = value & 255;
        this[offset + 1] = value >>> 8;
        return offset + 2;
      };
      Buffer3.prototype.writeInt16BE = function writeInt16BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 2, 32767, -32768);
        this[offset] = value >>> 8;
        this[offset + 1] = value & 255;
        return offset + 2;
      };
      Buffer3.prototype.writeInt32LE = function writeInt32LE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 2147483647, -2147483648);
        this[offset] = value & 255;
        this[offset + 1] = value >>> 8;
        this[offset + 2] = value >>> 16;
        this[offset + 3] = value >>> 24;
        return offset + 4;
      };
      Buffer3.prototype.writeInt32BE = function writeInt32BE(value, offset, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) checkInt(this, value, offset, 4, 2147483647, -2147483648);
        if (value < 0) value = 4294967295 + value + 1;
        this[offset] = value >>> 24;
        this[offset + 1] = value >>> 16;
        this[offset + 2] = value >>> 8;
        this[offset + 3] = value & 255;
        return offset + 4;
      };
      Buffer3.prototype.writeBigInt64LE = defineBigIntMethod(function writeBigInt64LE(value, offset = 0) {
        return wrtBigUInt64LE(this, value, offset, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
      });
      Buffer3.prototype.writeBigInt64BE = defineBigIntMethod(function writeBigInt64BE(value, offset = 0) {
        return wrtBigUInt64BE(this, value, offset, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
      });
      function checkIEEE754(buf, value, offset, ext, max, min) {
        if (offset + ext > buf.length) throw new RangeError("Index out of range");
        if (offset < 0) throw new RangeError("Index out of range");
      }
      function writeFloat(buf, value, offset, littleEndian, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          checkIEEE754(buf, value, offset, 4, 34028234663852886e22, -34028234663852886e22);
        }
        ieee754.write(buf, value, offset, littleEndian, 23, 4);
        return offset + 4;
      }
      Buffer3.prototype.writeFloatLE = function writeFloatLE(value, offset, noAssert) {
        return writeFloat(this, value, offset, true, noAssert);
      };
      Buffer3.prototype.writeFloatBE = function writeFloatBE(value, offset, noAssert) {
        return writeFloat(this, value, offset, false, noAssert);
      };
      function writeDouble(buf, value, offset, littleEndian, noAssert) {
        value = +value;
        offset = offset >>> 0;
        if (!noAssert) {
          checkIEEE754(buf, value, offset, 8, 17976931348623157e292, -17976931348623157e292);
        }
        ieee754.write(buf, value, offset, littleEndian, 52, 8);
        return offset + 8;
      }
      Buffer3.prototype.writeDoubleLE = function writeDoubleLE(value, offset, noAssert) {
        return writeDouble(this, value, offset, true, noAssert);
      };
      Buffer3.prototype.writeDoubleBE = function writeDoubleBE(value, offset, noAssert) {
        return writeDouble(this, value, offset, false, noAssert);
      };
      Buffer3.prototype.copy = function copy(target, targetStart, start, end) {
        if (!Buffer3.isBuffer(target)) throw new TypeError("argument should be a Buffer");
        if (!start) start = 0;
        if (!end && end !== 0) end = this.length;
        if (targetStart >= target.length) targetStart = target.length;
        if (!targetStart) targetStart = 0;
        if (end > 0 && end < start) end = start;
        if (end === start) return 0;
        if (target.length === 0 || this.length === 0) return 0;
        if (targetStart < 0) {
          throw new RangeError("targetStart out of bounds");
        }
        if (start < 0 || start >= this.length) throw new RangeError("Index out of range");
        if (end < 0) throw new RangeError("sourceEnd out of bounds");
        if (end > this.length) end = this.length;
        if (target.length - targetStart < end - start) {
          end = target.length - targetStart + start;
        }
        const len = end - start;
        if (this === target && typeof Uint8Array.prototype.copyWithin === "function") {
          this.copyWithin(targetStart, start, end);
        } else {
          Uint8Array.prototype.set.call(
            target,
            this.subarray(start, end),
            targetStart
          );
        }
        return len;
      };
      Buffer3.prototype.fill = function fill(val2, start, end, encoding) {
        if (typeof val2 === "string") {
          if (typeof start === "string") {
            encoding = start;
            start = 0;
            end = this.length;
          } else if (typeof end === "string") {
            encoding = end;
            end = this.length;
          }
          if (encoding !== void 0 && typeof encoding !== "string") {
            throw new TypeError("encoding must be a string");
          }
          if (typeof encoding === "string" && !Buffer3.isEncoding(encoding)) {
            throw new TypeError("Unknown encoding: " + encoding);
          }
          if (val2.length === 1) {
            const code = val2.charCodeAt(0);
            if (encoding === "utf8" && code < 128 || encoding === "latin1") {
              val2 = code;
            }
          }
        } else if (typeof val2 === "number") {
          val2 = val2 & 255;
        } else if (typeof val2 === "boolean") {
          val2 = Number(val2);
        }
        if (start < 0 || this.length < start || this.length < end) {
          throw new RangeError("Out of range index");
        }
        if (end <= start) {
          return this;
        }
        start = start >>> 0;
        end = end === void 0 ? this.length : end >>> 0;
        if (!val2) val2 = 0;
        let i;
        if (typeof val2 === "number") {
          for (i = start; i < end; ++i) {
            this[i] = val2;
          }
        } else {
          const bytes = Buffer3.isBuffer(val2) ? val2 : Buffer3.from(val2, encoding);
          const len = bytes.length;
          if (len === 0) {
            throw new TypeError('The value "' + val2 + '" is invalid for argument "value"');
          }
          for (i = 0; i < end - start; ++i) {
            this[i + start] = bytes[i % len];
          }
        }
        return this;
      };
      var errors = {};
      function E(sym, getMessage, Base) {
        errors[sym] = class NodeError extends Base {
          constructor() {
            super();
            Object.defineProperty(this, "message", {
              value: getMessage.apply(this, arguments),
              writable: true,
              configurable: true
            });
            this.name = `${this.name} [${sym}]`;
            this.stack;
            delete this.name;
          }
          get code() {
            return sym;
          }
          set code(value) {
            Object.defineProperty(this, "code", {
              configurable: true,
              enumerable: true,
              value,
              writable: true
            });
          }
          toString() {
            return `${this.name} [${sym}]: ${this.message}`;
          }
        };
      }
      E(
        "ERR_BUFFER_OUT_OF_BOUNDS",
        function(name) {
          if (name) {
            return `${name} is outside of buffer bounds`;
          }
          return "Attempt to access memory outside buffer bounds";
        },
        RangeError
      );
      E(
        "ERR_INVALID_ARG_TYPE",
        function(name, actual) {
          return `The "${name}" argument must be of type number. Received type ${typeof actual}`;
        },
        TypeError
      );
      E(
        "ERR_OUT_OF_RANGE",
        function(str, range, input) {
          let msg = `The value of "${str}" is out of range.`;
          let received = input;
          if (Number.isInteger(input) && Math.abs(input) > 2 ** 32) {
            received = addNumericalSeparator(String(input));
          } else if (typeof input === "bigint") {
            received = String(input);
            if (input > BigInt(2) ** BigInt(32) || input < -(BigInt(2) ** BigInt(32))) {
              received = addNumericalSeparator(received);
            }
            received += "n";
          }
          msg += ` It must be ${range}. Received ${received}`;
          return msg;
        },
        RangeError
      );
      function addNumericalSeparator(val2) {
        let res = "";
        let i = val2.length;
        const start = val2[0] === "-" ? 1 : 0;
        for (; i >= start + 4; i -= 3) {
          res = `_${val2.slice(i - 3, i)}${res}`;
        }
        return `${val2.slice(0, i)}${res}`;
      }
      function checkBounds(buf, offset, byteLength2) {
        validateNumber(offset, "offset");
        if (buf[offset] === void 0 || buf[offset + byteLength2] === void 0) {
          boundsError(offset, buf.length - (byteLength2 + 1));
        }
      }
      function checkIntBI(value, min, max, buf, offset, byteLength2) {
        if (value > max || value < min) {
          const n = typeof min === "bigint" ? "n" : "";
          let range;
          if (byteLength2 > 3) {
            if (min === 0 || min === BigInt(0)) {
              range = `>= 0${n} and < 2${n} ** ${(byteLength2 + 1) * 8}${n}`;
            } else {
              range = `>= -(2${n} ** ${(byteLength2 + 1) * 8 - 1}${n}) and < 2 ** ${(byteLength2 + 1) * 8 - 1}${n}`;
            }
          } else {
            range = `>= ${min}${n} and <= ${max}${n}`;
          }
          throw new errors.ERR_OUT_OF_RANGE("value", range, value);
        }
        checkBounds(buf, offset, byteLength2);
      }
      function validateNumber(value, name) {
        if (typeof value !== "number") {
          throw new errors.ERR_INVALID_ARG_TYPE(name, "number", value);
        }
      }
      function boundsError(value, length, type) {
        if (Math.floor(value) !== value) {
          validateNumber(value, type);
          throw new errors.ERR_OUT_OF_RANGE(type || "offset", "an integer", value);
        }
        if (length < 0) {
          throw new errors.ERR_BUFFER_OUT_OF_BOUNDS();
        }
        throw new errors.ERR_OUT_OF_RANGE(
          type || "offset",
          `>= ${type ? 1 : 0} and <= ${length}`,
          value
        );
      }
      var INVALID_BASE64_RE = /[^+/0-9A-Za-z-_]/g;
      function base64clean(str) {
        str = str.split("=")[0];
        str = str.trim().replace(INVALID_BASE64_RE, "");
        if (str.length < 2) return "";
        while (str.length % 4 !== 0) {
          str = str + "=";
        }
        return str;
      }
      function utf8ToBytes(string, units) {
        units = units || Infinity;
        let codePoint;
        const length = string.length;
        let leadSurrogate = null;
        const bytes = [];
        for (let i = 0; i < length; ++i) {
          codePoint = string.charCodeAt(i);
          if (codePoint > 55295 && codePoint < 57344) {
            if (!leadSurrogate) {
              if (codePoint > 56319) {
                if ((units -= 3) > -1) bytes.push(239, 191, 189);
                continue;
              } else if (i + 1 === length) {
                if ((units -= 3) > -1) bytes.push(239, 191, 189);
                continue;
              }
              leadSurrogate = codePoint;
              continue;
            }
            if (codePoint < 56320) {
              if ((units -= 3) > -1) bytes.push(239, 191, 189);
              leadSurrogate = codePoint;
              continue;
            }
            codePoint = (leadSurrogate - 55296 << 10 | codePoint - 56320) + 65536;
          } else if (leadSurrogate) {
            if ((units -= 3) > -1) bytes.push(239, 191, 189);
          }
          leadSurrogate = null;
          if (codePoint < 128) {
            if ((units -= 1) < 0) break;
            bytes.push(codePoint);
          } else if (codePoint < 2048) {
            if ((units -= 2) < 0) break;
            bytes.push(
              codePoint >> 6 | 192,
              codePoint & 63 | 128
            );
          } else if (codePoint < 65536) {
            if ((units -= 3) < 0) break;
            bytes.push(
              codePoint >> 12 | 224,
              codePoint >> 6 & 63 | 128,
              codePoint & 63 | 128
            );
          } else if (codePoint < 1114112) {
            if ((units -= 4) < 0) break;
            bytes.push(
              codePoint >> 18 | 240,
              codePoint >> 12 & 63 | 128,
              codePoint >> 6 & 63 | 128,
              codePoint & 63 | 128
            );
          } else {
            throw new Error("Invalid code point");
          }
        }
        return bytes;
      }
      function asciiToBytes(str) {
        const byteArray = [];
        for (let i = 0; i < str.length; ++i) {
          byteArray.push(str.charCodeAt(i) & 255);
        }
        return byteArray;
      }
      function utf16leToBytes(str, units) {
        let c, hi, lo;
        const byteArray = [];
        for (let i = 0; i < str.length; ++i) {
          if ((units -= 2) < 0) break;
          c = str.charCodeAt(i);
          hi = c >> 8;
          lo = c % 256;
          byteArray.push(lo);
          byteArray.push(hi);
        }
        return byteArray;
      }
      function base64ToBytes(str) {
        return base64.toByteArray(base64clean(str));
      }
      function blitBuffer(src, dst, offset, length) {
        let i;
        for (i = 0; i < length; ++i) {
          if (i + offset >= dst.length || i >= src.length) break;
          dst[i + offset] = src[i];
        }
        return i;
      }
      function isInstance(obj, type) {
        return obj instanceof type || obj != null && obj.constructor != null && obj.constructor.name != null && obj.constructor.name === type.name;
      }
      function numberIsNaN(obj) {
        return obj !== obj;
      }
      var hexSliceLookupTable = (function() {
        const alphabet = "0123456789abcdef";
        const table = new Array(256);
        for (let i = 0; i < 16; ++i) {
          const i16 = i * 16;
          for (let j = 0; j < 16; ++j) {
            table[i16 + j] = alphabet[i] + alphabet[j];
          }
        }
        return table;
      })();
      function defineBigIntMethod(fn) {
        return typeof BigInt === "undefined" ? BufferBigIntNotDefined : fn;
      }
      function BufferBigIntNotDefined() {
        throw new Error("BigInt not supported");
      }
    }
  });

  // node_modules/fit-file-parser/dist/binary.js
  var import_buffer = __toESM(require_buffer(), 1);

  // node_modules/fit-file-parser/dist/profile-lookup-data.js
  var FIT_PROFILE_COURSE_POINTS = {
    0: "generic",
    1: "summit",
    2: "valley",
    3: "water",
    4: "food",
    5: "danger",
    6: "left",
    7: "right",
    8: "straight",
    9: "first_aid",
    10: "fourth_category",
    11: "third_category",
    12: "second_category",
    13: "first_category",
    14: "hors_category",
    15: "sprint",
    16: "left_fork",
    17: "right_fork",
    18: "middle_fork",
    19: "slight_left",
    20: "sharp_left",
    21: "slight_right",
    22: "sharp_right",
    23: "u_turn",
    24: "segment_start",
    25: "segment_end",
    27: "campsite",
    28: "aid_station",
    29: "rest_area",
    30: "general_distance",
    31: "service",
    32: "energy_gel",
    33: "sports_drink",
    34: "mile_marker",
    35: "checkpoint",
    36: "shelter",
    37: "meeting_spot",
    38: "overlook",
    39: "toilet",
    40: "shower",
    41: "gear",
    42: "sharp_curve",
    43: "steep_incline",
    44: "tunnel",
    45: "bridge",
    46: "obstacle",
    47: "crossing",
    48: "store",
    49: "transition",
    50: "navaid",
    51: "transport",
    52: "alert",
    53: "info"
  };
  var FIT_PROFILE_GARMIN_PRODUCTS = {
    1: "hrm1",
    2: "axh01",
    3: "axb01",
    4: "axb02",
    5: "hrm2ss",
    6: "dsi_alf02",
    7: "hrm3ss",
    8: "hrm_run_single_byte_product_id",
    9: "bsm",
    10: "bcm",
    11: "axs01",
    12: "hrm_tri_single_byte_product_id",
    13: "hrm4_run_single_byte_product_id",
    14: "fr225_single_byte_product_id",
    15: "gen3_bsm_single_byte_product_id",
    16: "gen3_bcm_single_byte_product_id",
    22: "hrm_fit_single_byte_product_id",
    255: "o_hr",
    473: "fr301_china",
    474: "fr301_japan",
    475: "fr301_korea",
    494: "fr301_taiwan",
    717: "fr405",
    782: "fr50",
    987: "fr405_japan",
    988: "fr60",
    1011: "dsi_alf01",
    1018: "fr310xt",
    1036: "edge500",
    1124: "fr110",
    1169: "edge800",
    1199: "edge500_taiwan",
    1213: "edge500_japan",
    1253: "chirp",
    1274: "fr110_japan",
    1325: "edge200",
    1328: "fr910xt",
    1333: "edge800_taiwan",
    1334: "edge800_japan",
    1341: "alf04",
    1345: "fr610",
    1360: "fr210_japan",
    1380: "vector_ss",
    1381: "vector_cp",
    1386: "edge800_china",
    1387: "edge500_china",
    1405: "approach_g10",
    1410: "fr610_japan",
    1422: "edge500_korea",
    1436: "fr70",
    1446: "fr310xt4t",
    1461: "amx",
    1482: "fr10",
    1497: "edge800_korea",
    1499: "swim",
    1537: "fr910xt_china",
    1551: "fenix",
    1555: "edge200_taiwan",
    1561: "edge510",
    1567: "edge810",
    1570: "tempe",
    1600: "fr910xt_japan",
    1623: "fr620",
    1632: "fr220",
    1664: "fr910xt_korea",
    1688: "fr10_japan",
    1721: "edge810_japan",
    1735: "virb_elite",
    1736: "edge_touring",
    1742: "edge510_japan",
    1743: "hrm_tri",
    1752: "hrm_run",
    1765: "fr920xt",
    1821: "edge510_asia",
    1822: "edge810_china",
    1823: "edge810_taiwan",
    1836: "edge1000",
    1837: "vivo_fit",
    1853: "virb_remote",
    1885: "vivo_ki",
    1903: "fr15",
    1907: "vivo_active",
    1918: "edge510_korea",
    1928: "fr620_japan",
    1929: "fr620_china",
    1930: "fr220_japan",
    1931: "fr220_china",
    1936: "approach_s6",
    1956: "vivo_smart",
    1967: "fenix2",
    1988: "epix",
    2050: "fenix3",
    2052: "edge1000_taiwan",
    2053: "edge1000_japan",
    2061: "fr15_japan",
    2067: "edge520",
    2070: "edge1000_china",
    2072: "fr620_russia",
    2073: "fr220_russia",
    2079: "vector_s",
    2100: "edge1000_korea",
    2130: "fr920xt_taiwan",
    2131: "fr920xt_china",
    2132: "fr920xt_japan",
    2134: "virbx",
    2135: "vivo_smart_apac",
    2140: "etrex_touch",
    2147: "edge25",
    2148: "fr25",
    2150: "vivo_fit2",
    2153: "fr225",
    2156: "fr630",
    2157: "fr230",
    2158: "fr735xt",
    2160: "vivo_active_apac",
    2161: "vector2",
    2162: "vector2s",
    2172: "virbxe",
    2173: "fr620_taiwan",
    2174: "fr220_taiwan",
    2175: "truswing",
    2187: "d2airvenu",
    2188: "fenix3_china",
    2189: "fenix3_twn",
    2192: "varia_headlight",
    2193: "varia_taillight_old",
    2204: "edge_explore1000",
    2219: "fr225_asia",
    2225: "varia_radar_taillight",
    2226: "varia_radar_display",
    2238: "edge20",
    2260: "edge520_asia",
    2261: "edge520_japan",
    2262: "d2_bravo",
    2266: "approach_s20",
    2271: "vivo_smart2",
    2274: "edge1000_thai",
    2276: "varia_remote",
    2288: "edge25_asia",
    2289: "edge25_jpn",
    2290: "edge20_asia",
    2292: "approach_x40",
    2293: "fenix3_japan",
    2294: "vivo_smart_emea",
    2310: "fr630_asia",
    2311: "fr630_jpn",
    2313: "fr230_jpn",
    2327: "hrm4_run",
    2332: "epix_japan",
    2337: "vivo_active_hr",
    2347: "vivo_smart_gps_hr",
    2348: "vivo_smart_hr",
    2361: "vivo_smart_hr_asia",
    2362: "vivo_smart_gps_hr_asia",
    2368: "vivo_move",
    2379: "varia_taillight",
    2396: "fr235_asia",
    2397: "fr235_japan",
    2398: "varia_vision",
    2406: "vivo_fit3",
    2407: "fenix3_korea",
    2408: "fenix3_sea",
    2413: "fenix3_hr",
    2417: "virb_ultra30",
    2429: "index_smart_scale",
    2431: "fr235",
    2432: "fenix3_chronos",
    2441: "oregon7xx",
    2444: "rino7xx",
    2457: "epix_korea",
    2473: "fenix3_hr_chn",
    2474: "fenix3_hr_twn",
    2475: "fenix3_hr_jpn",
    2476: "fenix3_hr_sea",
    2477: "fenix3_hr_kor",
    2496: "nautix",
    2497: "vivo_active_hr_apac",
    2503: "fr35",
    2512: "oregon7xx_ww",
    2530: "edge820",
    2531: "edge_explore820",
    2533: "fr735xt_apac",
    2534: "fr735xt_japan",
    2544: "fenix5s",
    2547: "d2_bravo_titanium",
    2567: "varia_ut800",
    2593: "running_dynamics_pod",
    2599: "edge820_china",
    2600: "edge820_japan",
    2604: "fenix5x",
    2606: "vivo_fit_jr",
    2622: "vivo_smart3",
    2623: "vivo_sport",
    2628: "edge820_taiwan",
    2629: "edge820_korea",
    2630: "edge820_sea",
    2650: "fr35_hebrew",
    2656: "approach_s60",
    2667: "fr35_apac",
    2668: "fr35_japan",
    2675: "fenix3_chronos_asia",
    2687: "virb360",
    2691: "fr935",
    2697: "fenix5",
    2700: "vivoactive3",
    2713: "edge1030",
    2727: "fr35_sea",
    2733: "fr235_china_nfc",
    2769: "foretrex601_701",
    2772: "vivo_move_hr",
    2787: "vector3",
    2796: "fenix5_asia",
    2797: "fenix5s_asia",
    2798: "fenix5x_asia",
    2806: "approach_z80",
    2814: "fr35_korea",
    2819: "d2charlie",
    2831: "vivo_smart3_apac",
    2832: "vivo_sport_apac",
    2833: "fr935_asia",
    2859: "descent",
    2878: "vivo_fit4",
    2886: "fr645",
    2888: "fr645m",
    2891: "fr30",
    2900: "fenix5s_plus",
    2909: "edge130",
    2924: "edge1030_asia",
    2927: "vivosmart4",
    2945: "vivo_move_hr_asia",
    2962: "approach_x10",
    2977: "fr30_asia",
    2988: "vivoactive3m_w",
    3003: "fr645_asia",
    3004: "fr645m_asia",
    3011: "edge_explore",
    3028: "gpsmap66",
    3049: "approach_s10",
    3066: "vivoactive3m_l",
    3076: "fr245",
    3077: "fr245_music",
    3085: "approach_g80",
    3092: "edge130_asia",
    3095: "edge1030_bontrager",
    3110: "fenix5_plus",
    3111: "fenix5x_plus",
    3112: "edge520_plus",
    3113: "fr945",
    3121: "edge530",
    3122: "edge830",
    3126: "instinct_esports",
    3134: "fenix5s_plus_apac",
    3135: "fenix5x_plus_apac",
    3142: "edge520_plus_apac",
    3143: "descent_t1",
    3144: "fr235l_asia",
    3145: "fr245_asia",
    3163: "vivo_active3m_apac",
    3192: "gen3_bsm",
    3193: "gen3_bcm",
    3218: "vivo_smart4_asia",
    3224: "vivoactive4_small",
    3225: "vivoactive4_large",
    3226: "venu",
    3246: "marq_driver",
    3247: "marq_aviator",
    3248: "marq_captain",
    3249: "marq_commander",
    3250: "marq_expedition",
    3251: "marq_athlete",
    3258: "descent_mk2",
    3282: "fr45",
    3284: "gpsmap66i",
    3287: "fenix6_s_sport",
    3288: "fenix6_s",
    3289: "fenix6_sport",
    3290: "fenix6",
    3291: "fenix6x",
    3299: "hrm_dual",
    3300: "hrm_pro",
    3308: "vivo_move3_premium",
    3314: "approach_s40",
    3321: "fr245m_asia",
    3349: "edge530_apac",
    3350: "edge830_apac",
    3378: "vivo_move3",
    3387: "vivo_active4_small_asia",
    3388: "vivo_active4_large_asia",
    3389: "vivo_active4_oled_asia",
    3405: "swim2",
    3420: "marq_driver_asia",
    3421: "marq_aviator_asia",
    3422: "vivo_move3_asia",
    3441: "fr945_asia",
    3446: "vivo_active3t_chn",
    3448: "marq_captain_asia",
    3449: "marq_commander_asia",
    3450: "marq_expedition_asia",
    3451: "marq_athlete_asia",
    3461: "index_smart_scale2",
    3466: "instinct_solar",
    3469: "fr45_asia",
    3473: "vivoactive3_daimler",
    3498: "legacy_rey",
    3499: "legacy_darth_vader",
    3500: "legacy_captain_marvel",
    3501: "legacy_first_avenger",
    3512: "fenix6s_sport_asia",
    3513: "fenix6s_asia",
    3514: "fenix6_sport_asia",
    3515: "fenix6_asia",
    3516: "fenix6x_asia",
    3535: "legacy_captain_marvel_asia",
    3536: "legacy_first_avenger_asia",
    3537: "legacy_rey_asia",
    3538: "legacy_darth_vader_asia",
    3542: "descent_mk2s",
    3558: "edge130_plus",
    3570: "edge1030_plus",
    3578: "rally200",
    3589: "fr745",
    3596: "venusq_music",
    3599: "venusq_music_v2",
    3600: "venusq",
    3615: "lily",
    3624: "marq_adventurer",
    3638: "enduro",
    3639: "swim2_apac",
    3648: "marq_adventurer_asia",
    3652: "fr945_lte",
    3702: "descent_mk2_asia",
    3703: "venu2",
    3704: "venu2s",
    3737: "venu_daimler_asia",
    3739: "marq_golfer",
    3740: "venu_daimler",
    3794: "fr745_asia",
    3808: "varia_rct715",
    3809: "lily_asia",
    3812: "edge1030_plus_asia",
    3813: "edge130_plus_asia",
    3823: "approach_s12",
    3837: "venusq_asia",
    3843: "edge1040",
    3850: "marq_golfer_asia",
    3851: "venu2_plus",
    3865: "gnss",
    3869: "fr55",
    3872: "enduro_asia",
    3888: "instinct2",
    3889: "instinct2s",
    3905: "fenix7s",
    3906: "fenix7",
    3907: "fenix7x",
    3908: "fenix7s_apac",
    3909: "fenix7_apac",
    3910: "fenix7x_apac",
    3927: "approach_g12",
    3930: "descent_mk2s_asia",
    3934: "approach_s42",
    3943: "epix_gen2",
    3944: "epix_gen2_apac",
    3949: "venu2s_asia",
    3950: "venu2_asia",
    3978: "fr945_lte_asia",
    3982: "vivo_move_sport",
    3983: "vivomove_trend",
    3986: "approach_s12_asia",
    3990: "fr255_music",
    3991: "fr255_small_music",
    3992: "fr255",
    3993: "fr255_small",
    4001: "approach_g12_asia",
    4002: "approach_s42_asia",
    4005: "descent_g1",
    4017: "venu2_plus_asia",
    4024: "fr955",
    4033: "fr55_asia",
    4061: "edge540",
    4062: "edge840",
    4063: "vivosmart5",
    4071: "instinct2_asia",
    4105: "marq_gen2",
    4115: "venusq2",
    4116: "venusq2music",
    4124: "marq_gen2_aviator",
    4125: "d2_air_x10",
    4130: "hrm_pro_plus",
    4132: "descent_g1_asia",
    4135: "tactix7",
    4155: "instinct_crossover",
    4169: "edge_explore2",
    4222: "descent_mk3",
    4223: "descent_mk3i",
    4233: "approach_s70",
    4257: "fr265_large",
    4258: "fr265_small",
    4260: "venu3",
    4261: "venu3s",
    4265: "tacx_neo_smart",
    4266: "tacx_neo2_smart",
    4267: "tacx_neo2_t_smart",
    4268: "tacx_neo_smart_bike",
    4269: "tacx_satori_smart",
    4270: "tacx_flow_smart",
    4271: "tacx_vortex_smart",
    4272: "tacx_bushido_smart",
    4273: "tacx_genius_smart",
    4274: "tacx_flux_flux_s_smart",
    4275: "tacx_flux2_smart",
    4276: "tacx_magnum",
    4305: "edge1040_asia",
    4312: "epix_gen2_pro42",
    4313: "epix_gen2_pro47",
    4314: "epix_gen2_pro51",
    4315: "fr965",
    4341: "enduro2",
    4374: "fenix7s_pro_solar",
    4375: "fenix7_pro_solar",
    4376: "fenix7x_pro_solar",
    4380: "lily2",
    4394: "instinct2x",
    4426: "vivoactive5",
    4432: "fr165",
    4433: "fr165_music",
    4440: "edge1050",
    4442: "descent_t2",
    4446: "hrm_fit",
    4472: "marq_gen2_commander",
    4477: "lily_athlete",
    4525: "rally_x10",
    4532: "fenix8_solar",
    4533: "fenix8_solar_large",
    4534: "fenix8_small",
    4536: "fenix8",
    4556: "d2_mach1_pro",
    4565: "fr970",
    4570: "fr570_large",
    4574: "fr570_small",
    4575: "enduro3",
    4583: "instinct_e40mm",
    4584: "instinct_e45mm",
    4585: "instinct3_solar45mm",
    4586: "instinct3_amoled45mm",
    4587: "instinct3_amoled50mm",
    4588: "descent_g2",
    4595: "fenix7_pro_solar_no_wifi",
    4603: "venu_x1",
    4606: "hrm200",
    4625: "vivoactive6",
    4631: "fenix8_pro",
    4633: "edge550",
    4634: "edge850",
    4643: "venu4",
    4644: "venu4s",
    4647: "approach_s44",
    4655: "edge_mtb",
    4656: "approach_s50",
    4666: "fenix_e",
    4678: "instinct_crossover_amoled",
    4745: "bounce2",
    4759: "instinct3_solar50mm",
    4775: "tactix8_amoled",
    4776: "tactix8_solar",
    4814: "fr170_music",
    4815: "fr170",
    4825: "approach_j1",
    4874: "approach_s7243mm",
    4875: "approach_s7247mm",
    4879: "d2_mach2",
    4916: "fr702026",
    4944: "d2_air_x15",
    4952: "fenix9_pro43mm",
    4953: "fenix9_pro47mm",
    4954: "fenix9_pro51mm",
    4955: "fenix9_pro_solar47mm",
    4956: "fenix9_pro_solar51mm",
    5019: "cirqa_smart_band",
    5056: "d2_mach2_pro",
    5133: "fenix943mm",
    5134: "fenix9",
    5169: "enduro4",
    10007: "sdm4",
    10014: "edge_remote",
    20119: "training_center",
    20533: "tacx_training_app_win",
    20534: "tacx_training_app_mac",
    20565: "tacx_training_app_mac_catalyst",
    30045: "tacx_training_app_android",
    30046: "tacx_training_app_ios",
    30047: "tacx_training_app_legacy",
    30059: "training_peaks_virtual_ios",
    30060: "training_peaks_virtual_android",
    30061: "training_peaks_virtual_windows",
    30062: "training_peaks_virtual_mac_os",
    30063: "training_peaks_virtual_apple_tv",
    65531: "connectiq_simulator",
    65532: "android_antplus_plugin",
    65534: "connect"
  };
  var FIT_PROFILE_MANUFACTURERS = {
    1: "garmin",
    2: "garmin_fr405_antfs",
    3: "zephyr",
    4: "dayton",
    5: "idt",
    6: "srm",
    7: "quarq",
    8: "ibike",
    9: "saris",
    10: "spark_hk",
    11: "tanita",
    12: "echowell",
    13: "dynastream_oem",
    14: "nautilus",
    15: "dynastream",
    16: "timex",
    17: "metrigear",
    18: "xelic",
    19: "beurer",
    20: "cardiosport",
    21: "a_and_d",
    22: "hmm",
    23: "suunto",
    24: "thita_elektronik",
    25: "gpulse",
    26: "clean_mobile",
    27: "pedal_brain",
    28: "peaksware",
    29: "saxonar",
    30: "lemond_fitness",
    31: "dexcom",
    32: "wahoo_fitness",
    33: "octane_fitness",
    34: "archinoetics",
    35: "the_hurt_box",
    36: "citizen_systems",
    37: "magellan",
    38: "osynce",
    39: "holux",
    40: "concept2",
    41: "shimano",
    42: "one_giant_leap",
    43: "ace_sensor",
    44: "brim_brothers",
    45: "xplova",
    46: "perception_digital",
    47: "bf1systems",
    48: "pioneer",
    49: "spantec",
    50: "metalogics",
    51: "4iiiis",
    52: "seiko_epson",
    53: "seiko_epson_oem",
    54: "ifor_powell",
    55: "maxwell_guider",
    56: "star_trac",
    57: "breakaway",
    58: "alatech_technology_ltd",
    59: "mio_technology_europe",
    60: "rotor",
    61: "geonaute",
    62: "id_bike",
    63: "specialized",
    64: "wtek",
    65: "physical_enterprises",
    66: "north_pole_engineering",
    67: "bkool",
    68: "cateye",
    69: "stages_cycling",
    70: "sigmasport",
    71: "tomtom",
    72: "peripedal",
    73: "wattbike",
    76: "moxy",
    77: "ciclosport",
    78: "powerbahn",
    79: "acorn_projects_aps",
    80: "lifebeam",
    81: "bontrager",
    82: "wellgo",
    83: "scosche",
    84: "magura",
    85: "woodway",
    86: "elite",
    87: "nielsen_kellerman",
    88: "dk_city",
    89: "tacx",
    90: "direction_technology",
    91: "magtonic",
    92: "1partcarbon",
    93: "inside_ride_technologies",
    94: "sound_of_motion",
    95: "stryd",
    96: "icg",
    97: "mi_pulse",
    98: "bsx_athletics",
    99: "look",
    100: "campagnolo_srl",
    101: "body_bike_smart",
    102: "praxisworks",
    103: "limits_technology",
    104: "topaction_technology",
    105: "cosinuss",
    106: "fitcare",
    107: "magene",
    108: "giant_manufacturing_co",
    109: "tigrasport",
    110: "salutron",
    111: "technogym",
    112: "bryton_sensors",
    113: "latitude_limited",
    114: "soaring_technology",
    115: "igpsport",
    116: "thinkrider",
    117: "gopher_sport",
    118: "waterrower",
    119: "orangetheory",
    120: "inpeak",
    121: "kinetic",
    122: "johnson_health_tech",
    123: "polar_electro",
    124: "seesense",
    125: "nci_technology",
    126: "iqsquare",
    127: "leomo",
    128: "ifit_com",
    129: "coros_byte",
    130: "versa_design",
    131: "chileaf",
    132: "cycplus",
    133: "gravaa_byte",
    134: "sigeyi",
    135: "coospo",
    136: "geoid",
    137: "bosch",
    138: "kyto",
    139: "kinetic_sports",
    140: "decathlon_byte",
    141: "tq_systems",
    142: "tag_heuer",
    143: "keiser_fitness",
    144: "zwift_byte",
    145: "porsche_ep",
    146: "blackbird",
    147: "meilan_byte",
    148: "ezon",
    149: "laisi",
    150: "myzone",
    151: "abawo",
    152: "bafang",
    153: "luhong_technology",
    255: "development",
    257: "healthandlife",
    258: "lezyne",
    259: "scribe_labs",
    260: "zwift",
    261: "watteam",
    262: "recon",
    263: "favero_electronics",
    264: "dynovelo",
    265: "strava",
    266: "precor",
    267: "bryton",
    268: "sram",
    269: "navman",
    270: "cobi",
    271: "spivi",
    272: "mio_magellan",
    273: "evesports",
    274: "sensitivus_gauge",
    275: "podoon",
    276: "life_time_fitness",
    277: "falco_e_motors",
    278: "minoura",
    279: "cycliq",
    280: "luxottica",
    281: "trainer_road",
    282: "the_sufferfest",
    283: "fullspeedahead",
    284: "virtualtraining",
    285: "feedbacksports",
    286: "omata",
    287: "vdo",
    288: "magneticdays",
    289: "hammerhead",
    290: "kinetic_by_kurt",
    291: "shapelog",
    292: "dabuziduo",
    293: "jetblack",
    294: "coros",
    295: "virtugo",
    296: "velosense",
    297: "cycligentinc",
    298: "trailforks",
    299: "mahle_ebikemotion",
    300: "nurvv",
    301: "microprogram",
    302: "zone5cloud",
    303: "greenteg",
    304: "yamaha_motors",
    305: "whoop",
    306: "gravaa",
    307: "onelap",
    308: "monark_exercise",
    309: "form",
    310: "decathlon",
    311: "syncros",
    312: "heatup",
    313: "cannondale",
    314: "true_fitness",
    315: "r_gt_cycling",
    316: "vasa",
    317: "race_republic",
    318: "fazua",
    319: "oreka_training",
    320: "lsec",
    321: "lululemon_studio",
    322: "shanyue",
    323: "spinning_mda",
    324: "hilldating",
    325: "aero_sensor",
    326: "nike",
    327: "magicshine",
    328: "ictrainer",
    329: "absolute_cycling",
    330: "eo_swimbetter",
    331: "mywhoosh",
    332: "ravemen",
    333: "tektro_racing_products",
    334: "darad_innovation_corporation",
    335: "cycloptim",
    337: "runna",
    339: "zepp",
    340: "peloton",
    341: "carv",
    342: "tissot",
    345: "real_velo",
    346: "wetech",
    347: "jespr",
    348: "huawei",
    349: "gotoes",
    350: "cadence_app",
    5759: "actigraphcorp"
  };
  var FIT_PROFILE_SPORTS = {
    0: "generic",
    1: "running",
    2: "cycling",
    3: "transition",
    4: "fitness_equipment",
    5: "swimming",
    6: "basketball",
    7: "soccer",
    8: "tennis",
    9: "american_football",
    10: "training",
    11: "walking",
    12: "cross_country_skiing",
    13: "alpine_skiing",
    14: "snowboarding",
    15: "rowing",
    16: "mountaineering",
    17: "hiking",
    18: "multisport",
    19: "paddling",
    20: "flying",
    21: "e_biking",
    22: "motorcycling",
    23: "boating",
    24: "driving",
    25: "golf",
    26: "hang_gliding",
    27: "horseback_riding",
    28: "hunting",
    29: "fishing",
    30: "inline_skating",
    31: "rock_climbing",
    32: "sailing",
    33: "ice_skating",
    34: "sky_diving",
    35: "snowshoeing",
    36: "snowmobiling",
    37: "stand_up_paddleboarding",
    38: "surfing",
    39: "wakeboarding",
    40: "water_skiing",
    41: "kayaking",
    42: "rafting",
    43: "windsurfing",
    44: "kitesurfing",
    45: "tactical",
    46: "jumpmaster",
    47: "boxing",
    48: "floor_climbing",
    49: "baseball",
    53: "diving",
    56: "shooting",
    58: "winter_sport",
    59: "grinding",
    62: "hiit",
    63: "video_gaming",
    64: "racket",
    65: "wheelchair_push_walk",
    66: "wheelchair_push_run",
    67: "meditation",
    68: "para_sport",
    69: "disc_golf",
    70: "team_sport",
    71: "cricket",
    72: "rugby",
    73: "hockey",
    74: "lacrosse",
    75: "volleyball",
    76: "water_tubing",
    77: "wakesurfing",
    78: "water_sport",
    79: "archery",
    80: "mixed_martial_arts",
    81: "motor_sports",
    82: "snorkeling",
    83: "dance",
    84: "jump_rope",
    85: "pool_apnea",
    86: "mobility",
    87: "geocaching",
    88: "canoeing",
    254: "all"
  };
  var FIT_PROFILE_SUB_SPORTS = {
    0: "generic",
    1: "treadmill",
    2: "street",
    3: "trail",
    4: "track",
    5: "spin",
    6: "indoor_cycling",
    7: "road",
    8: "mountain",
    9: "downhill",
    10: "recumbent",
    11: "cyclocross",
    12: "hand_cycling",
    13: "track_cycling",
    14: "indoor_rowing",
    15: "elliptical",
    16: "stair_climbing",
    17: "lap_swimming",
    18: "open_water",
    19: "flexibility_training",
    20: "strength_training",
    21: "warm_up",
    22: "match",
    23: "exercise",
    24: "challenge",
    25: "indoor_skiing",
    26: "cardio_training",
    27: "indoor_walking",
    28: "e_bike_fitness",
    29: "bmx",
    30: "casual_walking",
    31: "speed_walking",
    32: "bike_to_run_transition",
    33: "run_to_bike_transition",
    34: "swim_to_bike_transition",
    35: "atv",
    36: "motocross",
    37: "backcountry",
    38: "resort",
    39: "rc_drone",
    40: "wingsuit",
    41: "whitewater",
    42: "skate_skiing",
    43: "yoga",
    44: "pilates",
    45: "indoor_running",
    46: "gravel_cycling",
    47: "e_bike_mountain",
    48: "commuting",
    49: "mixed_surface",
    50: "navigate",
    51: "track_me",
    52: "map",
    53: "single_gas_diving",
    54: "multi_gas_diving",
    55: "gauge_diving",
    56: "apnea_diving",
    57: "apnea_hunting",
    58: "virtual_activity",
    59: "obstacle",
    62: "breathing",
    63: "ccr_diving",
    65: "sail_race",
    66: "expedition",
    67: "ultra",
    68: "indoor_climbing",
    69: "bouldering",
    70: "hiit",
    71: "indoor_grinding",
    72: "hunting_with_dogs",
    73: "amrap",
    74: "emom",
    75: "tabata",
    77: "esport",
    78: "triathlon",
    79: "duathlon",
    80: "brick",
    81: "swim_run",
    82: "adventure_race",
    83: "trucker_workout",
    84: "pickleball",
    85: "padel",
    86: "indoor_wheelchair_walk",
    87: "indoor_wheelchair_run",
    88: "indoor_hand_cycling",
    90: "field",
    91: "ice",
    92: "ultimate",
    93: "platform",
    94: "squash",
    95: "badminton",
    96: "racquetball",
    97: "table_tennis",
    98: "overland",
    99: "trolling_motor",
    110: "fly_canopy",
    111: "fly_paraglide",
    112: "fly_paramotor",
    113: "fly_pressurized",
    114: "fly_navigate",
    115: "fly_timer",
    116: "fly_altimeter",
    117: "fly_wx",
    118: "fly_vfr",
    119: "fly_ifr",
    121: "dynamic_apnea",
    123: "enduro",
    124: "rucking",
    125: "rally",
    126: "pool_triathlon",
    127: "e_bike_enduro",
    153: "mountain_enduro",
    154: "mountain_downhill",
    254: "all"
  };

  // node_modules/fit-file-parser/dist/profile.js
  var PROFILE_MESSAGES = {
    0: {
      0: {
        field: "type",
        type: "file",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "manufacturer",
        type: "manufacturer",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "product",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "serial_number",
        type: "uint32z",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "time_created",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "number",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "product_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "file_id"
    },
    1: {
      0: {
        field: "languages",
        type: "uint8z",
        baseType: "uint8z",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "sports",
        type: "sport_bits0",
        baseType: "uint8z",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      21: {
        field: "workouts_supported",
        type: "workout_capabilities",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      23: {
        field: "connectivity_supported",
        type: "connectivity_capabilities",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "capabilities"
    },
    2: {
      0: {
        field: "active_time_zone",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "utc_offset",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "time_offset",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1,
        offset: 0,
        units: "s"
      },
      4: {
        field: "time_mode",
        type: "time_mode",
        baseType: "enum",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "time_zone_offset",
        type: "sint8",
        baseType: "sint8",
        array: true,
        scale: 4,
        offset: 0,
        units: "hr"
      },
      12: {
        field: "backlight_mode",
        type: "backlight_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      36: {
        field: "activity_tracker_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      39: {
        field: "clock_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      40: {
        field: "pages_enabled",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      46: {
        field: "move_alert_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      47: {
        field: "date_mode",
        type: "date_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      55: {
        field: "display_orientation",
        type: "display_orientation",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      56: {
        field: "mounting_side",
        type: "side",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      57: {
        field: "default_page",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      58: {
        field: "autosync_min_steps",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "steps"
      },
      59: {
        field: "autosync_min_time",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "minutes"
      },
      80: {
        field: "lactate_threshold_autodetect_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      86: {
        field: "ble_auto_upload_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      89: {
        field: "auto_sync_frequency",
        type: "auto_sync_frequency",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      90: {
        field: "auto_activity_detect",
        type: "auto_activity_detect",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      94: {
        field: "number_of_screens",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      95: {
        field: "smart_notification_display_orientation",
        type: "display_orientation",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      134: {
        field: "tap_interface",
        type: "switch",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      174: {
        field: "tap_sensitivity",
        type: "tap_sensitivity",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "device_settings"
    },
    3: {
      0: {
        field: "friendly_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "gender",
        type: "gender",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "age",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "years"
      },
      3: {
        field: "height",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      4: {
        field: "weight",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "kg"
      },
      5: {
        field: "language",
        type: "language",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "elev_setting",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "weight_setting",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "resting_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      9: {
        field: "default_max_running_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      10: {
        field: "default_max_biking_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      11: {
        field: "default_max_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      12: {
        field: "hr_setting",
        type: "display_heart",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "speed_setting",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "dist_setting",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      16: {
        field: "power_setting",
        type: "display_power",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      17: {
        field: "activity_class",
        type: "activity_class",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      18: {
        field: "position_setting",
        type: "display_position",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      21: {
        field: "temperature_setting",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      22: {
        field: "local_id",
        type: "user_local_id",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      23: {
        field: "global_id",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      28: {
        field: "wake_time",
        type: "localtime_into_day",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      29: {
        field: "sleep_time",
        type: "localtime_into_day",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      30: {
        field: "height_setting",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      31: {
        field: "user_running_step_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      32: {
        field: "user_walking_step_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      47: {
        field: "depth_setting",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      49: {
        field: "dive_count",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "user_profile"
    },
    4: {
      0: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "hrm_ant_id",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "log_hrv",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "hrm_ant_id_trans_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "hrm_profile"
    },
    5: {
      0: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "sdm_ant_id",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "sdm_cal_factor",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "%"
      },
      3: {
        field: "odometer",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      4: {
        field: "speed_source",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "sdm_ant_id_trans_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "odometer_rollover",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "sdm_profile"
    },
    6: {
      0: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "odometer",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      4: {
        field: "bike_spd_ant_id",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "bike_cad_ant_id",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "bike_spdcad_ant_id",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "bike_power_ant_id",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "custom_wheelsize",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      9: {
        field: "auto_wheelsize",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      10: {
        field: "bike_weight",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "kg"
      },
      11: {
        field: "power_cal_factor",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "%"
      },
      12: {
        field: "auto_wheel_cal",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "auto_power_zero",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "id",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      15: {
        field: "spd_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      16: {
        field: "cad_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      17: {
        field: "spdcad_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      18: {
        field: "power_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      19: {
        field: "crank_length",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 110,
        units: "mm"
      },
      20: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      21: {
        field: "bike_spd_ant_id_trans_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      22: {
        field: "bike_cad_ant_id_trans_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      23: {
        field: "bike_spdcad_ant_id_trans_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      24: {
        field: "bike_power_ant_id_trans_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      37: {
        field: "odometer_rollover",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      38: {
        field: "front_gear_num",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      39: {
        field: "front_gear",
        type: "uint8z",
        baseType: "uint8z",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      40: {
        field: "rear_gear_num",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      41: {
        field: "rear_gear",
        type: "uint8z",
        baseType: "uint8z",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      44: {
        field: "shimano_di2_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "bike_profile"
    },
    7: {
      1: {
        field: "max_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "threshold_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "functional_threshold_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "hr_calc_type",
        type: "hr_zone_calc",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "pwr_calc_type",
        type: "pwr_zone_calc",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "zones_target"
    },
    8: {
      1: {
        field: "high_bpm",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      2: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "hr_zone"
    },
    9: {
      1: {
        field: "high_value",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      2: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "power_zone"
    },
    10: {
      1: {
        field: "high_bpm",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "kcal / min"
      },
      3: {
        field: "fat_calories",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 10,
        offset: 0,
        units: "kcal / min"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "met_zone"
    },
    12: {
      0: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "sport"
    },
    13: {
      31: {
        field: "target_distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      32: {
        field: "target_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      33: {
        field: "target_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      153: {
        field: "precise_target_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e6,
        offset: 0,
        units: "m/s"
      },
      name: "training_settings"
    },
    15: {
      0: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "start_date",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "end_date",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "type",
        type: "goal",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "value",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "repeat",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "target_value",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "recurrence",
        type: "goal_recurrence",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "recurrence_value",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "source",
        type: "goal_source",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "goal"
    },
    18: {
      79: {
        field: "avg_strokes_per_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "strokes/length"
      },
      80: {
        field: "avg_swolf",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      106: {
        field: "num_segment_laps",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      107: {
        field: "front_gear_shift_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      108: {
        field: "rear_gear_shift_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      211: {
        field: "avg_grade_adjusted_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      0: {
        field: "event",
        type: "event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "event_type",
        type: "event_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "start_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "start_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      4: {
        field: "start_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      5: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "total_elapsed_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      8: {
        field: "total_timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      9: {
        field: "total_distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      10: {
        field: "total_cycles",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "cycles"
      },
      11: {
        field: "total_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      13: {
        field: "total_fat_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      14: {
        field: "avg_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      15: {
        field: "max_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      16: {
        field: "avg_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      17: {
        field: "max_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      18: {
        field: "avg_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      19: {
        field: "max_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      20: {
        field: "avg_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      21: {
        field: "max_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      22: {
        field: "total_ascent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      23: {
        field: "total_descent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      24: {
        field: "total_training_effect",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 10,
        offset: 0,
        units: ""
      },
      25: {
        field: "first_lap_index",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      26: {
        field: "num_laps",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      27: {
        field: "event_group",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      28: {
        field: "trigger",
        type: "session_trigger",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      29: {
        field: "nec_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      30: {
        field: "nec_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      31: {
        field: "swc_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      32: {
        field: "swc_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      33: {
        field: "num_lengths",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "lengths"
      },
      34: {
        field: "normalized_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      35: {
        field: "training_stress_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "tss"
      },
      36: {
        field: "intensity_factor",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "if"
      },
      37: {
        field: "left_right_balance",
        type: "left_right_balance100",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      38: {
        field: "end_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      39: {
        field: "end_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      41: {
        field: "avg_stroke_count",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 10,
        offset: 0,
        units: "strokes/lap"
      },
      42: {
        field: "avg_stroke_distance",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      43: {
        field: "swim_stroke",
        type: "swim_stroke",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: "swim_stroke"
      },
      44: {
        field: "pool_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      45: {
        field: "threshold_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      46: {
        field: "pool_length_unit",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      47: {
        field: "num_active_lengths",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "lengths"
      },
      48: {
        field: "total_work",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "J"
      },
      49: {
        field: "avg_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      50: {
        field: "max_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      51: {
        field: "gps_accuracy",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      52: {
        field: "avg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      53: {
        field: "avg_pos_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      54: {
        field: "avg_neg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      55: {
        field: "max_pos_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      56: {
        field: "max_neg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      57: {
        field: "avg_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      58: {
        field: "max_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      59: {
        field: "total_moving_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      60: {
        field: "avg_pos_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      61: {
        field: "avg_neg_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      62: {
        field: "max_pos_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      63: {
        field: "max_neg_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      64: {
        field: "min_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      65: {
        field: "time_in_hr_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      66: {
        field: "time_in_speed_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      67: {
        field: "time_in_cadence_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      68: {
        field: "time_in_power_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      69: {
        field: "avg_lap_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      70: {
        field: "best_lap_index",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      71: {
        field: "min_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      78: {
        field: "active_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      82: {
        field: "player_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      83: {
        field: "opponent_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      84: {
        field: "opponent_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      85: {
        field: "stroke_count",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      86: {
        field: "zone_count",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      87: {
        field: "max_ball_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m/s"
      },
      88: {
        field: "avg_ball_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m/s"
      },
      89: {
        field: "avg_vertical_oscillation",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "mm"
      },
      90: {
        field: "avg_stance_time_percent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      91: {
        field: "avg_stance_time",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "ms"
      },
      92: {
        field: "avg_fractional_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "rpm"
      },
      93: {
        field: "max_fractional_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "rpm"
      },
      94: {
        field: "total_fractional_cycles",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "cycles"
      },
      95: {
        field: "avg_total_hemoglobin_conc",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      96: {
        field: "min_total_hemoglobin_conc",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      97: {
        field: "max_total_hemoglobin_conc",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      98: {
        field: "avg_saturated_hemoglobin_percent",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 10,
        offset: 0,
        units: "%"
      },
      99: {
        field: "min_saturated_hemoglobin_percent",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 10,
        offset: 0,
        units: "%"
      },
      100: {
        field: "max_saturated_hemoglobin_percent",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 10,
        offset: 0,
        units: "%"
      },
      101: {
        field: "avg_left_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      102: {
        field: "avg_right_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      103: {
        field: "avg_left_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      104: {
        field: "avg_right_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      105: {
        field: "avg_combined_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      110: {
        field: "sport_profile_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      111: {
        field: "sport_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      112: {
        field: "time_standing",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      113: {
        field: "stand_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      114: {
        field: "avg_left_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      115: {
        field: "avg_right_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      116: {
        field: "avg_left_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      117: {
        field: "avg_left_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      118: {
        field: "avg_right_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      119: {
        field: "avg_right_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      120: {
        field: "avg_power_position",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      121: {
        field: "max_power_position",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      122: {
        field: "avg_cadence_position",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      123: {
        field: "max_cadence_position",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      124: {
        field: "enhanced_avg_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      125: {
        field: "enhanced_max_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      126: {
        field: "enhanced_avg_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      127: {
        field: "enhanced_min_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      128: {
        field: "enhanced_max_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      129: {
        field: "avg_lev_motor_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      130: {
        field: "max_lev_motor_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      131: {
        field: "lev_battery_consumption",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      132: {
        field: "avg_vertical_ratio",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      133: {
        field: "avg_stance_time_balance",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      134: {
        field: "avg_step_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "mm"
      },
      137: {
        field: "total_anaerobic_training_effect",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 10,
        offset: 0,
        units: ""
      },
      139: {
        field: "avg_vam",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      140: {
        field: "avg_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      141: {
        field: "max_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      142: {
        field: "surface_interval",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      143: {
        field: "start_cns",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      144: {
        field: "end_cns",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      145: {
        field: "start_n2",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      146: {
        field: "end_n2",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      147: {
        field: "avg_respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      148: {
        field: "max_respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      149: {
        field: "min_respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      150: {
        field: "min_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      155: {
        field: "o2_toxicity",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "OTUs"
      },
      156: {
        field: "dive_number",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      168: {
        field: "training_load_peak",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 65536,
        offset: 0,
        units: ""
      },
      169: {
        field: "enhanced_avg_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "Breaths/min"
      },
      170: {
        field: "enhanced_max_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "Breaths/min"
      },
      178: {
        field: "est_sweat_loss",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: "ml"
      },
      180: {
        field: "enhanced_min_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: ""
      },
      181: {
        field: "total_grit",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kGrit"
      },
      182: {
        field: "total_flow",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "Flow"
      },
      183: {
        field: "jump_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      186: {
        field: "avg_grit",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kGrit"
      },
      187: {
        field: "avg_flow",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "Flow"
      },
      188: {
        field: "primary_benefit",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: ""
      },
      192: {
        field: "workout_feel",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      193: {
        field: "workout_rpe",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      194: {
        field: "avg_spo2",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      195: {
        field: "avg_stress",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      196: {
        field: "metabolic_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      197: {
        field: "sdrr_hrv",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mS"
      },
      198: {
        field: "rmssd_hrv",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mS"
      },
      199: {
        field: "total_fractional_ascent",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      200: {
        field: "total_fractional_descent",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      205: {
        field: "beginning_potential_stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      206: {
        field: "ending_potential_stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      207: {
        field: "min_stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      208: {
        field: "avg_core_temperature",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      209: {
        field: "min_core_temperature",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      210: {
        field: "max_core_temperature",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "session"
    },
    19: {
      27: {
        field: "nec_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      28: {
        field: "nec_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      29: {
        field: "swc_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      30: {
        field: "swc_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      73: {
        field: "avg_swolf",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      90: {
        field: "avg_strokes_per_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "strokes / length"
      },
      96: {
        field: "front_gear_shift_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      97: {
        field: "rear_gear_shift_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      155: {
        field: "metabolic_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      161: {
        field: "avg_grade_adjusted_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      0: {
        field: "event",
        type: "event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "event_type",
        type: "event_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "start_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "start_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      4: {
        field: "start_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      5: {
        field: "end_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      6: {
        field: "end_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      7: {
        field: "total_elapsed_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      8: {
        field: "total_timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      9: {
        field: "total_distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      10: {
        field: "total_cycles",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "cycles"
      },
      11: {
        field: "total_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      12: {
        field: "total_fat_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      13: {
        field: "avg_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      14: {
        field: "max_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      15: {
        field: "avg_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      16: {
        field: "max_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      17: {
        field: "avg_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      18: {
        field: "max_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      19: {
        field: "avg_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      20: {
        field: "max_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      21: {
        field: "total_ascent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      22: {
        field: "total_descent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      23: {
        field: "intensity",
        type: "intensity",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      24: {
        field: "lap_trigger",
        type: "lap_trigger",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      25: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      26: {
        field: "event_group",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      32: {
        field: "num_lengths",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "lengths"
      },
      33: {
        field: "normalized_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      34: {
        field: "left_right_balance",
        type: "left_right_balance100",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      35: {
        field: "first_length_index",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      37: {
        field: "avg_stroke_distance",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      38: {
        field: "swim_stroke",
        type: "swim_stroke",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      39: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      40: {
        field: "num_active_lengths",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "lengths"
      },
      41: {
        field: "total_work",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "J"
      },
      42: {
        field: "avg_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      43: {
        field: "max_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      44: {
        field: "gps_accuracy",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      45: {
        field: "avg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      46: {
        field: "avg_pos_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      47: {
        field: "avg_neg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      48: {
        field: "max_pos_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      49: {
        field: "max_neg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      50: {
        field: "avg_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      51: {
        field: "max_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      52: {
        field: "total_moving_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      53: {
        field: "avg_pos_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      54: {
        field: "avg_neg_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      55: {
        field: "max_pos_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      56: {
        field: "max_neg_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      57: {
        field: "time_in_hr_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      58: {
        field: "time_in_speed_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      59: {
        field: "time_in_cadence_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      60: {
        field: "time_in_power_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      61: {
        field: "repetition_num",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      62: {
        field: "min_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      63: {
        field: "min_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      70: {
        field: "active_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      71: {
        field: "wkt_step_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      74: {
        field: "opponent_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      75: {
        field: "stroke_count",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      76: {
        field: "zone_count",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      77: {
        field: "avg_vertical_oscillation",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "mm"
      },
      78: {
        field: "avg_stance_time_percent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      79: {
        field: "avg_stance_time",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "ms"
      },
      80: {
        field: "avg_fractional_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "rpm"
      },
      81: {
        field: "max_fractional_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "rpm"
      },
      82: {
        field: "total_fractional_cycles",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "cycles"
      },
      83: {
        field: "player_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      84: {
        field: "avg_total_hemoglobin_conc",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      85: {
        field: "min_total_hemoglobin_conc",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      86: {
        field: "max_total_hemoglobin_conc",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      87: {
        field: "avg_saturated_hemoglobin_percent",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 10,
        offset: 0,
        units: "%"
      },
      88: {
        field: "min_saturated_hemoglobin_percent",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 10,
        offset: 0,
        units: "%"
      },
      89: {
        field: "max_saturated_hemoglobin_percent",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 10,
        offset: 0,
        units: "%"
      },
      91: {
        field: "avg_left_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      92: {
        field: "avg_right_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      93: {
        field: "avg_left_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      94: {
        field: "avg_right_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      95: {
        field: "avg_combined_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      98: {
        field: "time_standing",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      99: {
        field: "stand_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      100: {
        field: "avg_left_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      101: {
        field: "avg_right_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      102: {
        field: "avg_left_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      103: {
        field: "avg_left_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      104: {
        field: "avg_right_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      105: {
        field: "avg_right_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      106: {
        field: "avg_power_position",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      107: {
        field: "max_power_position",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      108: {
        field: "avg_cadence_position",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      109: {
        field: "max_cadence_position",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      110: {
        field: "enhanced_avg_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      111: {
        field: "enhanced_max_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      112: {
        field: "enhanced_avg_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      113: {
        field: "enhanced_min_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      114: {
        field: "enhanced_max_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      115: {
        field: "avg_lev_motor_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      116: {
        field: "max_lev_motor_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      117: {
        field: "lev_battery_consumption",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      118: {
        field: "avg_vertical_ratio",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      119: {
        field: "avg_stance_time_balance",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      120: {
        field: "avg_step_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "mm"
      },
      121: {
        field: "avg_vam",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      122: {
        field: "avg_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      123: {
        field: "max_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      124: {
        field: "min_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      136: {
        field: "enhanced_avg_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "Breaths/min"
      },
      137: {
        field: "enhanced_max_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "Breaths/min"
      },
      147: {
        field: "avg_respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      148: {
        field: "max_respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      149: {
        field: "total_grit",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kGrit"
      },
      150: {
        field: "total_flow",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "Flow"
      },
      151: {
        field: "jump_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      153: {
        field: "avg_grit",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kGrit"
      },
      154: {
        field: "avg_flow",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "Flow"
      },
      156: {
        field: "total_fractional_ascent",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      157: {
        field: "total_fractional_descent",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      158: {
        field: "avg_core_temperature",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      159: {
        field: "min_core_temperature",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      160: {
        field: "max_core_temperature",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "lap"
    },
    20: {
      0: {
        field: "position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      1: {
        field: "position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      2: {
        field: "altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      3: {
        field: "heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      4: {
        field: "cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      5: {
        field: "distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      6: {
        field: "speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      7: {
        field: "power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      8: {
        field: "compressed_speed_distance",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 100,
        offset: 0,
        units: "m/s"
      },
      9: {
        field: "grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      10: {
        field: "resistance",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "time_from_course",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      12: {
        field: "cycle_length",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      13: {
        field: "temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      17: {
        field: "speed1s",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 16,
        offset: 0,
        units: "m/s"
      },
      18: {
        field: "cycles",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "cycles"
      },
      19: {
        field: "total_cycles",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "cycles"
      },
      28: {
        field: "compressed_accumulated_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      29: {
        field: "accumulated_power",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      30: {
        field: "left_right_balance",
        type: "left_right_balance",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      31: {
        field: "gps_accuracy",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      32: {
        field: "vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      33: {
        field: "calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      39: {
        field: "vertical_oscillation",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "mm"
      },
      40: {
        field: "stance_time_percent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      41: {
        field: "stance_time",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "ms"
      },
      42: {
        field: "activity_type",
        type: "activity_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      43: {
        field: "left_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      44: {
        field: "right_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      45: {
        field: "left_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      46: {
        field: "right_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      47: {
        field: "combined_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      48: {
        field: "time128",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "s"
      },
      49: {
        field: "stroke_type",
        type: "stroke_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      50: {
        field: "zone",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      51: {
        field: "ball_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m/s"
      },
      52: {
        field: "cadence256",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 256,
        offset: 0,
        units: "rpm"
      },
      53: {
        field: "fractional_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "rpm"
      },
      54: {
        field: "total_hemoglobin_conc",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      55: {
        field: "total_hemoglobin_conc_min",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      56: {
        field: "total_hemoglobin_conc_max",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "g/dL"
      },
      57: {
        field: "saturated_hemoglobin_percent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "%"
      },
      58: {
        field: "saturated_hemoglobin_percent_min",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "%"
      },
      59: {
        field: "saturated_hemoglobin_percent_max",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "%"
      },
      62: {
        field: "device_index",
        type: "device_index",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      67: {
        field: "left_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      68: {
        field: "right_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      69: {
        field: "left_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      70: {
        field: "left_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      71: {
        field: "right_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      72: {
        field: "right_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      73: {
        field: "enhanced_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      78: {
        field: "enhanced_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      81: {
        field: "battery_soc",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      82: {
        field: "motor_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      83: {
        field: "vertical_ratio",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      84: {
        field: "stance_time_balance",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      85: {
        field: "step_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "mm"
      },
      87: {
        field: "cycle_length16",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      90: {
        field: "garmin_performance_condition",
        type: "sint8",
        scale: 1,
        offset: 0,
        units: ""
      },
      91: {
        field: "absolute_pressure",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "Pa"
      },
      92: {
        field: "depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      93: {
        field: "next_stop_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      94: {
        field: "next_stop_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      95: {
        field: "time_to_surface",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      96: {
        field: "ndl_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      97: {
        field: "cns_load",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      98: {
        field: "n2_load",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      99: {
        field: "respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      108: {
        field: "enhanced_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "Breaths/min"
      },
      114: {
        field: "grit",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      115: {
        field: "flow",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      116: {
        field: "current_stress",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: ""
      },
      117: {
        field: "ebike_travel_range",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "km"
      },
      118: {
        field: "ebike_battery_level",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      119: {
        field: "ebike_assist_mode",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "depends on sensor"
      },
      120: {
        field: "ebike_assist_level_percent",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      123: {
        field: "air_time_remaining",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      124: {
        field: "pressure_sac",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "bar/min"
      },
      125: {
        field: "volume_sac",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "L/min"
      },
      126: {
        field: "rmv",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "L/min"
      },
      127: {
        field: "ascent_rate",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      129: {
        field: "po2",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      137: {
        field: "potential_stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      138: {
        field: "stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      139: {
        field: "core_temperature",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "record"
    },
    21: {
      0: {
        field: "event",
        type: "event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "event_type",
        type: "event_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "data16",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "data",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "event_group",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "opponent_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "front_gear_num",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "front_gear",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "rear_gear_num",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "rear_gear",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "device_index",
        type: "device_index",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "activity_type",
        type: "activity_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      15: {
        field: "start_timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      21: {
        field: "radar_threat_level_max",
        type: "radar_threat_level_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      22: {
        field: "radar_threat_count",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      23: {
        field: "radar_threat_avg_approach_speed",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 10,
        offset: 0,
        units: "m/s"
      },
      24: {
        field: "radar_threat_max_approach_speed",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 10,
        offset: 0,
        units: "m/s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "event"
    },
    23: {
      0: {
        field: "device_index",
        type: "device_index",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "device_type",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "manufacturer",
        type: "manufacturer",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "serial_number",
        type: "uint32z",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "product",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "software_version",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: ""
      },
      6: {
        field: "hardware_version",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "cum_operating_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      10: {
        field: "battery_voltage",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 256,
        offset: 0,
        units: "V"
      },
      11: {
        field: "battery_status",
        type: "battery_status",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      18: {
        field: "sensor_position",
        type: "body_location",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      19: {
        field: "descriptor",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      20: {
        field: "ant_transmission_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      21: {
        field: "ant_device_number",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      22: {
        field: "ant_network",
        type: "ant_network",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      24: {
        field: "ant_id",
        type: "uint32z",
        scale: 1,
        offset: 0,
        units: ""
      },
      25: {
        field: "source_type",
        type: "source_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      27: {
        field: "product_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      32: {
        field: "battery_level",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "%"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "device_info"
    },
    26: {
      4: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "capabilities",
        type: "workout_capabilities",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "num_valid_steps",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "wkt_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "pool_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      15: {
        field: "pool_length_unit",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      17: {
        field: "wkt_description",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "workout"
    },
    27: {
      0: {
        field: "wkt_step_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "duration_type",
        type: "wkt_step_duration",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "duration_value",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "target_type",
        type: "wkt_step_target",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "target_value",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "custom_target_value_low",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "custom_target_value_high",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "intensity",
        type: "intensity",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "notes",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "equipment",
        type: "workout_equipment",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "exercise_category",
        type: "exercise_category",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "exercise_name",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "exercise_weight",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "kg"
      },
      13: {
        field: "weight_display_unit",
        type: "fit_base_unit",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      19: {
        field: "secondary_target_type",
        type: "wkt_step_target",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      20: {
        field: "secondary_target_value",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      21: {
        field: "secondary_custom_target_value_low",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      22: {
        field: "secondary_custom_target_value_high",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "workout_step"
    },
    28: {
      0: {
        field: "manufacturer",
        type: "manufacturer",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "product",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "serial_number",
        type: "uint32z",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "time_created",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "completed",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "type",
        type: "schedule",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "scheduled_time",
        type: "local_date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "schedule"
    },
    30: {
      0: {
        field: "weight",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "kg"
      },
      1: {
        field: "percent_fat",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      2: {
        field: "percent_hydration",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      3: {
        field: "visceral_fat_mass",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "kg"
      },
      4: {
        field: "bone_mass",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "kg"
      },
      5: {
        field: "muscle_mass",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "kg"
      },
      7: {
        field: "basal_met",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 4,
        offset: 0,
        units: "kcal/day"
      },
      8: {
        field: "physique_rating",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "active_met",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 4,
        offset: 0,
        units: "kcal/day"
      },
      10: {
        field: "metabolic_age",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "years"
      },
      11: {
        field: "visceral_fat_rating",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "user_profile_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "bmi",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "kg/m^2"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "weight_scale"
    },
    31: {
      4: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "capabilities",
        type: "course_capabilities",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "course"
    },
    32: {
      1: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      3: {
        field: "position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      4: {
        field: "distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      5: {
        field: "type",
        type: "course_point",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "favorite",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "course_point"
    },
    33: {
      0: {
        field: "timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      2: {
        field: "calories",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      3: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "elapsed_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      5: {
        field: "sessions",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "active_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      9: {
        field: "sport_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "totals"
    },
    34: {
      0: {
        field: "total_timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      1: {
        field: "num_sessions",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "type",
        type: "activity",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "event",
        type: "event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "event_type",
        type: "event_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "local_timestamp",
        type: "local_date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "event_group",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "activity"
    },
    35: {
      3: {
        field: "version",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: ""
      },
      5: {
        field: "part_number",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "software"
    },
    37: {
      0: {
        field: "type",
        type: "file",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "flags",
        type: "file_flags",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "directory",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "max_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "max_size",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "bytes"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "file_capabilities"
    },
    38: {
      0: {
        field: "file",
        type: "file",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "mesg_num",
        type: "mesg_num",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "count_type",
        type: "mesg_count",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "mesg_capabilities"
    },
    39: {
      0: {
        field: "file",
        type: "file",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "mesg_num",
        type: "mesg_num",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "field_num",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "field_capabilities"
    },
    49: {
      0: {
        field: "software_version",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "hardware_version",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "file_creator"
    },
    51: {
      0: {
        field: "systolic_pressure",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "mmHg"
      },
      1: {
        field: "diastolic_pressure",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "mmHg"
      },
      2: {
        field: "mean_arterial_pressure",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "mmHg"
      },
      3: {
        field: "map3_sample_mean",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "mmHg"
      },
      4: {
        field: "map_morning_values",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "mmHg"
      },
      5: {
        field: "map_evening_values",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "mmHg"
      },
      6: {
        field: "heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      7: {
        field: "heart_rate_type",
        type: "hr_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "status",
        type: "bp_status",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "user_profile_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "blood_pressure"
    },
    53: {
      0: {
        field: "high_value",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      1: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "speed_zone"
    },
    55: {
      0: {
        field: "device_index",
        type: "device_index",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      2: {
        field: "distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      3: {
        field: "cycles",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 2,
        offset: 0,
        units: "cycles"
      },
      4: {
        field: "active_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      5: {
        field: "activity_type",
        type: "activity_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "activity_subtype",
        type: "activity_subtype",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "activity_level",
        type: "activity_level",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "distance16",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "100 * m"
      },
      9: {
        field: "cycles16",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "2 * cycles (steps)"
      },
      10: {
        field: "active_time16",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      11: {
        field: "local_timestamp",
        type: "local_date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "temperature",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      14: {
        field: "temperature_min",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      15: {
        field: "temperature_max",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "C"
      },
      16: {
        field: "activity_time",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "minutes"
      },
      19: {
        field: "active_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      24: {
        field: "current_activity_type_intensity",
        type: "byte",
        baseType: "byte",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      25: {
        field: "timestamp_min8",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "min"
      },
      26: {
        field: "timestamp16",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      27: {
        field: "heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      28: {
        field: "intensity",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 10,
        offset: 0,
        units: ""
      },
      29: {
        field: "duration_min",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "min"
      },
      30: {
        field: "duration",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      31: {
        field: "ascent",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      32: {
        field: "descent",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      33: {
        field: "moderate_activity_minutes",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "minutes"
      },
      34: {
        field: "vigorous_activity_minutes",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "minutes"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "monitoring"
    },
    72: {
      0: {
        field: "type",
        type: "file",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "manufacturer",
        type: "manufacturer",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "product",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "serial_number",
        type: "uint32z",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "time_created",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "training_file"
    },
    78: {
      0: {
        field: "time",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      name: "hrv"
    },
    79: {
      0: {
        field: "vo2_max",
        type: "uint16",
        scale: 292.57142857142856,
        offset: 0,
        units: "ml/kg/min"
      },
      1: {
        field: "age",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "years"
      },
      2: {
        field: "height",
        type: "uint8",
        scale: 100,
        offset: 0,
        units: "m"
      },
      3: {
        field: "weight",
        type: "uint16",
        scale: 10,
        offset: 0,
        units: "kg"
      },
      4: {
        field: "gender",
        type: "gender",
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "max_heart_rate",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      8: {
        field: "remaining_recovery_time",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "lthr",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      12: {
        field: "ltpower",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: "watts"
      },
      13: {
        field: "ltspeed",
        type: "uint16",
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      16: {
        field: "start_of_activity",
        type: "date_time",
        scale: 1,
        offset: 0,
        units: ""
      },
      19: {
        field: "first_vo2_max",
        type: "uint32",
        scale: 18724.571428571428,
        offset: 0,
        units: "ml/kg/min"
      },
      35: {
        field: "end_of_previous_activity",
        type: "date_time",
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "user_metrics"
    },
    80: {
      0: {
        field: "fractional_timestamp",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 32768,
        offset: 0,
        units: "s"
      },
      1: {
        field: "mesg_id",
        type: "byte",
        baseType: "byte",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "mesg_data",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "channel_number",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "data",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "ant_rx"
    },
    81: {
      0: {
        field: "fractional_timestamp",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 32768,
        offset: 0,
        units: "s"
      },
      1: {
        field: "mesg_id",
        type: "byte",
        baseType: "byte",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "mesg_data",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "channel_number",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "data",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "ant_tx"
    },
    82: {
      0: {
        field: "channel_number",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "device_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "device_number",
        type: "uint16z",
        baseType: "uint16z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "transmission_type",
        type: "uint8z",
        baseType: "uint8z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "device_index",
        type: "device_index",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "ant_channel_id"
    },
    101: {
      0: {
        field: "event",
        type: "event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "event_type",
        type: "event_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "start_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "total_elapsed_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      4: {
        field: "total_timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      5: {
        field: "total_strokes",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "strokes"
      },
      6: {
        field: "avg_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      7: {
        field: "swim_stroke",
        type: "swim_stroke",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: "swim_stroke"
      },
      9: {
        field: "avg_swimming_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "strokes/min"
      },
      10: {
        field: "event_group",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "total_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      12: {
        field: "length_type",
        type: "length_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      18: {
        field: "player_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      19: {
        field: "opponent_score",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      20: {
        field: "stroke_count",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      21: {
        field: "zone_count",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      22: {
        field: "enhanced_avg_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "Breaths/min"
      },
      23: {
        field: "enhanced_max_respiration_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "Breaths/min"
      },
      24: {
        field: "avg_respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      25: {
        field: "max_respiration_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "length"
    },
    103: {
      0: {
        field: "local_timestamp",
        type: "local_date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "activity_type",
        type: "activity_type",
        baseType: "enum",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "cycles_to_distance",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 5e3,
        offset: 0,
        units: "m/cycle"
      },
      4: {
        field: "cycles_to_calories",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 5e3,
        offset: 0,
        units: "kcal/cycle"
      },
      5: {
        field: "resting_metabolic_rate",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal / day"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "monitoring_info"
    },
    104: {
      2: {
        field: "capacity",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "%"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "battery"
    },
    105: {
      name: "pad"
    },
    106: {
      0: {
        field: "manufacturer",
        type: "manufacturer",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "product",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "slave_device"
    },
    127: {
      0: {
        field: "bluetooth_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "bluetooth_le_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "ant_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "live_tracking_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "weather_conditions_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "weather_alerts_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "auto_activity_upload_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "course_download_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "workout_download_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "gps_ephemeris_download_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "incident_detection_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "grouptrack_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "connectivity"
    },
    128: {
      0: {
        field: "weather_report",
        type: "weather_report",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      2: {
        field: "condition",
        type: "weather_status",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "wind_direction",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "degrees"
      },
      4: {
        field: "wind_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      5: {
        field: "precipitation_probability",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "temperature_feels_like",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      7: {
        field: "relative_humidity",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "location",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "observed_at_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "observed_location_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      11: {
        field: "observed_location_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      12: {
        field: "day_of_week",
        type: "day_of_week",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "high_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      14: {
        field: "low_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "weather_conditions"
    },
    129: {
      0: {
        field: "report_id",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "issue_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "expire_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "severity",
        type: "weather_severity",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "type",
        type: "weather_severe_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "weather_alert"
    },
    131: {
      0: {
        field: "high_value",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      1: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "cadence_zone"
    },
    132: {
      0: {
        field: "fractional_timestamp",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 32768,
        offset: 0,
        units: "s"
      },
      1: {
        field: "time256",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 256,
        offset: 0,
        units: "s"
      },
      6: {
        field: "filtered_bpm",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      9: {
        field: "event_timestamp",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1024,
        offset: 0,
        units: "s"
      },
      10: {
        field: "event_timestamp12",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1024,
        offset: 0,
        units: "s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "hr"
    },
    140: {
      1: {
        field: "new_max_heart_rate",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      4: {
        field: "aerobic_training_effect",
        type: "uint8",
        scale: 10,
        offset: 0,
        units: ""
      },
      7: {
        field: "vo2_max",
        type: "uint32",
        scale: 18724.571428571428,
        offset: 0,
        units: "ml/kg/min"
      },
      9: {
        field: "recovery_time",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: "min"
      },
      11: {
        field: "sport",
        type: "sport",
        scale: 1,
        offset: 0,
        units: ""
      },
      20: {
        field: "anaerobic_training_effect",
        type: "uint8",
        scale: 10,
        offset: 0,
        units: ""
      },
      29: {
        field: "first_vo2_max",
        type: "uint32",
        scale: 18724.571428571428,
        offset: 0,
        units: "ml/kg/min"
      },
      41: {
        field: "primary_benefit",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: ""
      },
      60: {
        field: "total_ascent",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: "m"
      },
      61: {
        field: "total_descent",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: "m"
      },
      62: {
        field: "avg_power",
        type: "uint16",
        scale: 1,
        offset: 0,
        units: "watts"
      },
      63: {
        field: "avg_heart_rate",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      name: "activity_metrics"
    },
    142: {
      0: {
        field: "event",
        type: "event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "event_type",
        type: "event_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "start_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "start_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      4: {
        field: "start_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      5: {
        field: "end_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      6: {
        field: "end_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      7: {
        field: "total_elapsed_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      8: {
        field: "total_timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      9: {
        field: "total_distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      10: {
        field: "total_cycles",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "cycles"
      },
      11: {
        field: "total_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      12: {
        field: "total_fat_calories",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      13: {
        field: "avg_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      14: {
        field: "max_speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      15: {
        field: "avg_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      16: {
        field: "max_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      17: {
        field: "avg_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      18: {
        field: "max_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      19: {
        field: "avg_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      20: {
        field: "max_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      21: {
        field: "total_ascent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      22: {
        field: "total_descent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      23: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      24: {
        field: "event_group",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      25: {
        field: "nec_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      26: {
        field: "nec_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      27: {
        field: "swc_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      28: {
        field: "swc_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      29: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      30: {
        field: "normalized_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      31: {
        field: "left_right_balance",
        type: "left_right_balance100",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      32: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      33: {
        field: "total_work",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "J"
      },
      34: {
        field: "avg_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      35: {
        field: "max_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      36: {
        field: "gps_accuracy",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      37: {
        field: "avg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      38: {
        field: "avg_pos_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      39: {
        field: "avg_neg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      40: {
        field: "max_pos_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      41: {
        field: "max_neg_grade",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "%"
      },
      42: {
        field: "avg_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      43: {
        field: "max_temperature",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "C"
      },
      44: {
        field: "total_moving_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      45: {
        field: "avg_pos_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      46: {
        field: "avg_neg_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      47: {
        field: "max_pos_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      48: {
        field: "max_neg_vertical_speed",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      49: {
        field: "time_in_hr_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      50: {
        field: "time_in_speed_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      51: {
        field: "time_in_cadence_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      52: {
        field: "time_in_power_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      53: {
        field: "repetition_num",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      54: {
        field: "min_altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      55: {
        field: "min_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      56: {
        field: "active_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      57: {
        field: "wkt_step_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      58: {
        field: "sport_event",
        type: "sport_event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      59: {
        field: "avg_left_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      60: {
        field: "avg_right_torque_effectiveness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      61: {
        field: "avg_left_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      62: {
        field: "avg_right_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      63: {
        field: "avg_combined_pedal_smoothness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 2,
        offset: 0,
        units: "percent"
      },
      64: {
        field: "status",
        type: "segment_lap_status",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      65: {
        field: "uuid",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      66: {
        field: "avg_fractional_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "rpm"
      },
      67: {
        field: "max_fractional_cadence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "rpm"
      },
      68: {
        field: "total_fractional_cycles",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 128,
        offset: 0,
        units: "cycles"
      },
      69: {
        field: "front_gear_shift_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      70: {
        field: "rear_gear_shift_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      71: {
        field: "time_standing",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      72: {
        field: "stand_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      73: {
        field: "avg_left_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      74: {
        field: "avg_right_pco",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "mm"
      },
      75: {
        field: "avg_left_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      76: {
        field: "avg_left_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      77: {
        field: "avg_right_power_phase",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      78: {
        field: "avg_right_power_phase_peak",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 0.7111111,
        offset: 0,
        units: "degrees"
      },
      79: {
        field: "avg_power_position",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      80: {
        field: "max_power_position",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      81: {
        field: "avg_cadence_position",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      82: {
        field: "max_cadence_position",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      83: {
        field: "manufacturer",
        type: "manufacturer",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      84: {
        field: "total_grit",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kGrit"
      },
      85: {
        field: "total_flow",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "Flow"
      },
      86: {
        field: "avg_grit",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kGrit"
      },
      87: {
        field: "avg_flow",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "Flow"
      },
      89: {
        field: "total_fractional_ascent",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      90: {
        field: "total_fractional_descent",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      91: {
        field: "enhanced_avg_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      92: {
        field: "enhanced_max_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      93: {
        field: "enhanced_min_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "segment_lap"
    },
    145: {
      0: {
        field: "memo",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "mesg_num",
        type: "mesg_num",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "parent_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "field_num",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "data",
        type: "uint8z",
        baseType: "uint8z",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      250: {
        field: "part_index",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "memo_glob"
    },
    148: {
      0: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "uuid",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "user_profile_primary_key",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "device_id",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "default_race_leader",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "delete_status",
        type: "segment_delete_status",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "selection_type",
        type: "segment_selection_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "segment_id"
    },
    149: {
      0: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "type",
        type: "segment_leaderboard_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "group_primary_key",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "activity_id",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "segment_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      5: {
        field: "activity_id_string",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "segment_leaderboard_entry"
    },
    150: {
      1: {
        field: "position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      2: {
        field: "position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      3: {
        field: "distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      4: {
        field: "altitude",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      5: {
        field: "leader_time",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      6: {
        field: "enhanced_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "segment_point"
    },
    151: {
      1: {
        field: "file_uuid",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "user_profile_primary_key",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "leader_type",
        type: "segment_leaderboard_type",
        baseType: "enum",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "leader_group_primary_key",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "leader_activity_id",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "leader_activity_id_string",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "default_race_leader",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "segment_file"
    },
    158: {
      0: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "num_valid_steps",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "first_step_index",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "pool_length",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      5: {
        field: "pool_length_unit",
        type: "display_measure",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "workout_session"
    },
    159: {
      0: {
        field: "mode",
        type: "watchface_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "layout",
        type: "byte",
        baseType: "byte",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "watchface_settings"
    },
    160: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      2: {
        field: "position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      3: {
        field: "enhanced_altitude",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      4: {
        field: "enhanced_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      5: {
        field: "heading",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "degrees"
      },
      6: {
        field: "utc_timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      7: {
        field: "velocity",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "m/s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "gps_metadata"
    },
    161: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "camera_event_type",
        type: "camera_event_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "camera_file_uuid",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "camera_orientation",
        type: "camera_orientation_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "camera_event"
    },
    162: {
      0: {
        field: "fractional_timestamp",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 32768,
        offset: 0,
        units: "s"
      },
      1: {
        field: "system_timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      2: {
        field: "fractional_system_timestamp",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 32768,
        offset: 0,
        units: "s"
      },
      3: {
        field: "local_timestamp",
        type: "local_date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      4: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      5: {
        field: "system_timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "timestamp_correlation"
    },
    164: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "sample_time_offset",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "gyro_x",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      3: {
        field: "gyro_y",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      4: {
        field: "gyro_z",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      5: {
        field: "calibrated_gyro_x",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "deg/s"
      },
      6: {
        field: "calibrated_gyro_y",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "deg/s"
      },
      7: {
        field: "calibrated_gyro_z",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "deg/s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "gyroscope_data"
    },
    165: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "sample_time_offset",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "accel_x",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      3: {
        field: "accel_y",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      4: {
        field: "accel_z",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      5: {
        field: "calibrated_accel_x",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "g"
      },
      6: {
        field: "calibrated_accel_y",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "g"
      },
      7: {
        field: "calibrated_accel_z",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "g"
      },
      8: {
        field: "compressed_calibrated_accel_x",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "mG"
      },
      9: {
        field: "compressed_calibrated_accel_y",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "mG"
      },
      10: {
        field: "compressed_calibrated_accel_z",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "mG"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "accelerometer_data"
    },
    167: {
      0: {
        field: "sensor_type",
        type: "sensor_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "calibration_factor",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "calibration_divisor",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      3: {
        field: "level_shift",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "offset_cal",
        type: "sint32",
        baseType: "sint32",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "orientation_matrix",
        type: "sint32",
        baseType: "sint32",
        array: true,
        scale: 65535,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "three_d_sensor_calibration"
    },
    169: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "frame_number",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "video_frame"
    },
    174: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "time_offset",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "pid",
        type: "byte",
        baseType: "byte",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "raw_data",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "pid_data_size",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "system_time",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "start_timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "start_timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "obdii_data"
    },
    177: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "sentence",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "nmea_sentence"
    },
    178: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "system_time",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "pitch",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 10430.38,
        offset: 0,
        units: "radians"
      },
      3: {
        field: "roll",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 10430.38,
        offset: 0,
        units: "radians"
      },
      4: {
        field: "accel_lateral",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "m/s^2"
      },
      5: {
        field: "accel_normal",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "m/s^2"
      },
      6: {
        field: "turn_rate",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1024,
        offset: 0,
        units: "radians/second"
      },
      7: {
        field: "stage",
        type: "attitude_stage",
        baseType: "enum",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "attitude_stage_complete",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "%"
      },
      9: {
        field: "track",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 10430.38,
        offset: 0,
        units: "radians"
      },
      10: {
        field: "validity",
        type: "attitude_validity",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "aviation_attitude"
    },
    184: {
      0: {
        field: "url",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "hosting_provider",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "duration",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      name: "video"
    },
    185: {
      0: {
        field: "message_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "text",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "video_title"
    },
    186: {
      0: {
        field: "message_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "text",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "video_description"
    },
    187: {
      0: {
        field: "clip_number",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "start_timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "start_timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "end_timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "end_timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "clip_start",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      7: {
        field: "clip_end",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      name: "video_clip"
    },
    188: {
      0: {
        field: "enabled",
        type: "switch",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "ohr_settings"
    },
    200: {
      0: {
        field: "screen_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "field_count",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "layout",
        type: "exd_layout",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "screen_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "exd_screen_configuration"
    },
    201: {
      0: {
        field: "screen_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "concept_field",
        type: "byte",
        baseType: "byte",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "field_id",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "concept_count",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "display_type",
        type: "exd_display_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "title",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "exd_data_field_configuration"
    },
    202: {
      0: {
        field: "screen_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "concept_field",
        type: "byte",
        baseType: "byte",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "field_id",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "concept_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "data_page",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "concept_key",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "scaling",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "data_units",
        type: "exd_data_units",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "qualifier",
        type: "exd_qualifiers",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "descriptor",
        type: "exd_descriptors",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "is_signed",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "exd_data_concept_configuration"
    },
    206: {
      0: {
        field: "developer_data_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "field_definition_number",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "fit_base_type_id",
        type: "fit_base_type",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "field_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "array",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "components",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "scale",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "offset",
        type: "sint8",
        baseType: "sint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "units",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "bits",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "accumulate",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "fit_base_unit_id",
        type: "fit_base_unit",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "native_mesg_num",
        type: "mesg_num",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      15: {
        field: "native_field_num",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "field_description"
    },
    207: {
      0: {
        field: "developer_id",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "application_id",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "manufacturer_id",
        type: "manufacturer",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "developer_data_index",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "application_version",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "developer_data_id"
    },
    208: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "sample_time_offset",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "mag_x",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      3: {
        field: "mag_y",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      4: {
        field: "mag_z",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      5: {
        field: "calibrated_mag_x",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "G"
      },
      6: {
        field: "calibrated_mag_y",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "G"
      },
      7: {
        field: "calibrated_mag_z",
        type: "float32",
        baseType: "float32",
        array: true,
        scale: 1,
        offset: 0,
        units: "G"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "magnetometer_data"
    },
    209: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "sample_time_offset",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "baro_pres",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1,
        offset: 0,
        units: "Pa"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "barometer_data"
    },
    210: {
      0: {
        field: "sensor_type",
        type: "sensor_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "calibration_factor",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "calibration_divisor",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "counts"
      },
      3: {
        field: "level_shift",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "offset_cal",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "one_d_sensor_calibration"
    },
    211: {
      0: {
        field: "resting_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      1: {
        field: "current_day_resting_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "monitoring_hr_data"
    },
    216: {
      0: {
        field: "reference_mesg",
        type: "mesg_num",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "reference_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "time_in_hr_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      3: {
        field: "time_in_speed_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      4: {
        field: "time_in_cadence_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      5: {
        field: "time_in_power_zone",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      6: {
        field: "hr_zone_high_boundary",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      7: {
        field: "speed_zone_high_boundary",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      8: {
        field: "cadence_zone_high_bondary",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "rpm"
      },
      9: {
        field: "power_zone_high_boundary",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "watts"
      },
      10: {
        field: "hr_calc_type",
        type: "hr_zone_calc",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "max_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "resting_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "threshold_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "pwr_calc_type",
        type: "pwr_zone_calc",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      15: {
        field: "functional_threshold_power",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "time_in_zone"
    },
    225: {
      0: {
        field: "duration",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      3: {
        field: "repetitions",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "weight",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 16,
        offset: 0,
        units: "kg"
      },
      5: {
        field: "set_type",
        type: "set_type",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "start_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "category",
        type: "exercise_category",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "category_subtype",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "weight_display_unit",
        type: "fit_base_unit",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "wkt_step_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "set"
    },
    227: {
      0: {
        field: "stress_level_value",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "stress_level_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "stress_level"
    },
    229: {
      0: {
        field: "update_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "vo2_max",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 10,
        offset: 0,
        units: "mL/kg/min"
      },
      5: {
        field: "sport",
        type: "sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "sub_sport",
        type: "sub_sport",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "max_met_category",
        type: "max_met_category",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "calibrated_data",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "hr_source",
        type: "max_met_heart_rate_source",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "speed_source",
        type: "max_met_speed_source",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "max_met_data"
    },
    258: {
      0: {
        field: "name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "model",
        type: "tissue_model_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "gf_low",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      3: {
        field: "gf_high",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      4: {
        field: "water_type",
        type: "water_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "water_density",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kg/m^3"
      },
      6: {
        field: "po2_warn",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      7: {
        field: "po2_critical",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      8: {
        field: "po2_deco",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      9: {
        field: "safety_stop_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "bottom_depth",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "bottom_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      12: {
        field: "apnea_countdown_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "apnea_countdown_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "backlight_mode",
        type: "dive_backlight_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      15: {
        field: "backlight_brightness",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      16: {
        field: "backlight_timeout",
        type: "backlight_timeout",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      17: {
        field: "repeat_dive_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      18: {
        field: "safety_stop_time",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      19: {
        field: "heart_rate_source_type",
        type: "source_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      20: {
        field: "heart_rate_source",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      21: {
        field: "travel_gas",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      22: {
        field: "ccr_low_setpoint_switch_mode",
        type: "ccr_setpoint_switch_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      23: {
        field: "ccr_low_setpoint",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      24: {
        field: "ccr_low_setpoint_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      25: {
        field: "ccr_high_setpoint_switch_mode",
        type: "ccr_setpoint_switch_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      26: {
        field: "ccr_high_setpoint",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 100,
        offset: 0,
        units: "percent"
      },
      27: {
        field: "ccr_high_setpoint_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      29: {
        field: "gas_consumption_display",
        type: "gas_consumption_rate_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      30: {
        field: "up_key_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      35: {
        field: "dive_sounds",
        type: "tone",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      36: {
        field: "last_stop_multiple",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 10,
        offset: 0,
        units: ""
      },
      37: {
        field: "no_fly_time_mode",
        type: "no_fly_time_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "dive_settings"
    },
    259: {
      0: {
        field: "helium_content",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      1: {
        field: "oxygen_content",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      2: {
        field: "status",
        type: "dive_gas_status",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "mode",
        type: "dive_gas_mode",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "dive_gas"
    },
    262: {
      0: {
        field: "depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      1: {
        field: "time",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      2: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "alarm_type",
        type: "dive_alarm_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "sound",
        type: "tone",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "dive_types",
        type: "sub_sport",
        baseType: "enum",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "id",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "popup_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "trigger_on_descent",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "trigger_on_ascent",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "repeating",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "speed",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "mps"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "dive_alarm"
    },
    264: {
      0: {
        field: "exercise_category",
        type: "exercise_category",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "exercise_name",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "wkt_step_name",
        type: "string",
        baseType: "string",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "exercise_title"
    },
    268: {
      0: {
        field: "reference_mesg",
        type: "mesg_num",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "reference_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "avg_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      3: {
        field: "max_depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      4: {
        field: "surface_interval",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      5: {
        field: "start_cns",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      6: {
        field: "end_cns",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      7: {
        field: "start_n2",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      8: {
        field: "end_n2",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      9: {
        field: "o2_toxicity",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "OTUs"
      },
      10: {
        field: "dive_number",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "bottom_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      12: {
        field: "avg_pressure_sac",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "bar/min"
      },
      13: {
        field: "avg_volume_sac",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "L/min"
      },
      14: {
        field: "avg_rmv",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "L/min"
      },
      15: {
        field: "descent_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      16: {
        field: "ascent_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      17: {
        field: "avg_ascent_rate",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      22: {
        field: "avg_descent_rate",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      23: {
        field: "max_ascent_rate",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      24: {
        field: "max_descent_rate",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      25: {
        field: "hang_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "dive_summary"
    },
    269: {
      0: {
        field: "reading_spo2",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      1: {
        field: "reading_confidence",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "mode",
        type: "spo2_measurement_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "spo2_data"
    },
    275: {
      0: {
        field: "sleep_level",
        type: "sleep_level",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "sleep_level"
    },
    285: {
      0: {
        field: "distance",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      1: {
        field: "height",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      2: {
        field: "rotations",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "hang_time",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      4: {
        field: "score",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      6: {
        field: "position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      7: {
        field: "speed",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      8: {
        field: "enhanced_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "jump"
    },
    289: {
      0: {
        field: "time",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "energy_total",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "zero_cross_cnt",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "instance",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "time_above_threshold",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 25,
        offset: 0,
        units: "s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "aad_accel_features"
    },
    290: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "time",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "beat_intervals"
    },
    297: {
      0: {
        field: "respiration_rate",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "breaths/min"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "respiration_rate"
    },
    302: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "sampling_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "accel_x",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1.024,
        offset: 0,
        units: "mG"
      },
      3: {
        field: "accel_y",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1.024,
        offset: 0,
        units: "mG"
      },
      4: {
        field: "accel_z",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1.024,
        offset: 0,
        units: "mG"
      },
      5: {
        field: "timestamp32k",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_accelerometer_data"
    },
    304: {
      0: {
        field: "processing_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "steps",
        type: "uint32",
        baseType: "uint32",
        array: true,
        scale: 1,
        offset: 0,
        units: "steps"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_step_data"
    },
    305: {
      0: {
        field: "processing_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "reading_spo2",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      2: {
        field: "confidence",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_spo2_data"
    },
    306: {
      0: {
        field: "processing_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "stress_level",
        type: "sint8",
        baseType: "sint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "hsa_stress_data"
    },
    307: {
      0: {
        field: "processing_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "respiration_rate",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 100,
        offset: 0,
        units: "breaths/min"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_respiration_data"
    },
    308: {
      0: {
        field: "processing_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "status",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_heart_rate_data"
    },
    312: {
      0: {
        field: "split_type",
        type: "split_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "total_elapsed_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      2: {
        field: "total_timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      3: {
        field: "total_distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      4: {
        field: "avg_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      9: {
        field: "start_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      13: {
        field: "total_ascent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      14: {
        field: "total_descent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      21: {
        field: "start_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      22: {
        field: "start_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      23: {
        field: "end_position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      24: {
        field: "end_position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      25: {
        field: "max_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      26: {
        field: "avg_vert_speed",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      27: {
        field: "end_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      28: {
        field: "total_calories",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      74: {
        field: "start_elevation",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 5,
        offset: -500,
        units: "m"
      },
      78: {
        field: "active_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      107: {
        field: "beginning_potential_stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      108: {
        field: "ending_potential_stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      109: {
        field: "min_stamina",
        type: "uint8",
        scale: 1,
        offset: 0,
        units: "percent"
      },
      110: {
        field: "total_moving_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "split"
    },
    313: {
      0: {
        field: "split_type",
        type: "split_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "num_splits",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "total_timer_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      5: {
        field: "total_distance",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "m"
      },
      6: {
        field: "avg_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      7: {
        field: "max_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      8: {
        field: "total_ascent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      9: {
        field: "total_descent",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      10: {
        field: "avg_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      11: {
        field: "max_heart_rate",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: "bpm"
      },
      12: {
        field: "avg_vert_speed",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      13: {
        field: "total_calories",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "kcal"
      },
      65: {
        field: "active_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      77: {
        field: "total_moving_time",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "s"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "split_summary"
    },
    314: {
      0: {
        field: "processing_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "level",
        type: "sint8",
        baseType: "sint8",
        array: true,
        scale: 1,
        offset: 0,
        units: "percent"
      },
      2: {
        field: "charged",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "uncharged",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_body_battery_data"
    },
    315: {
      0: {
        field: "event_id",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_event"
    },
    317: {
      0: {
        field: "position_lat",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      1: {
        field: "position_long",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "semicircles"
      },
      2: {
        field: "climb_pro_event",
        type: "climb_pro_event",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "climb_number",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "climb_category",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "current_dist",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: "m"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "climb_pro"
    },
    319: {
      0: {
        field: "sensor",
        type: "ant_channel_id",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "pressure",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "bar"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "tank_update"
    },
    323: {
      0: {
        field: "sensor",
        type: "ant_channel_id",
        baseType: "uint32z",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "start_pressure",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "bar"
      },
      2: {
        field: "end_pressure",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: "bar"
      },
      3: {
        field: "volume_used",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 100,
        offset: 0,
        units: "L"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "tank_summary"
    },
    346: {
      0: {
        field: "combined_awake_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "awake_time_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "awakenings_count_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "deep_sleep_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "sleep_duration_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "light_sleep_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "overall_sleep_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "sleep_quality_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "sleep_recovery_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "rem_sleep_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "sleep_restlessness_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "awakenings_count",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      14: {
        field: "interruptions_score",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      15: {
        field: "average_stress_during_sleep",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 100,
        offset: 0,
        units: ""
      },
      name: "sleep_assessment"
    },
    370: {
      0: {
        field: "weekly_average",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 128,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "last_night_average",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 128,
        offset: 0,
        units: "ms"
      },
      2: {
        field: "last_night5_min_high",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 128,
        offset: 0,
        units: "ms"
      },
      3: {
        field: "baseline_low_upper",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 128,
        offset: 0,
        units: "ms"
      },
      4: {
        field: "baseline_balanced_lower",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 128,
        offset: 0,
        units: "ms"
      },
      5: {
        field: "baseline_balanced_upper",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 128,
        offset: 0,
        units: "ms"
      },
      6: {
        field: "status",
        type: "hrv_status",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "hrv_status_summary"
    },
    371: {
      0: {
        field: "value",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 128,
        offset: 0,
        units: "ms"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "hrv_value"
    },
    372: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "data",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "time",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      3: {
        field: "quality",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "gap",
        type: "uint8",
        baseType: "uint8",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "raw_bbi"
    },
    375: {
      0: {
        field: "device_index",
        type: "device_index",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "battery_voltage",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 256,
        offset: 0,
        units: "V"
      },
      2: {
        field: "battery_status",
        type: "battery_status",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "battery_identifier",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "device_aux_battery_info"
    },
    376: {
      0: {
        field: "timestamp_ms",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "ms"
      },
      1: {
        field: "sampling_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "1/32768 s"
      },
      2: {
        field: "gyro_x",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 28.57143,
        offset: 0,
        units: "deg/s"
      },
      3: {
        field: "gyro_y",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 28.57143,
        offset: 0,
        units: "deg/s"
      },
      4: {
        field: "gyro_z",
        type: "sint16",
        baseType: "sint16",
        array: true,
        scale: 28.57143,
        offset: 0,
        units: "deg/s"
      },
      5: {
        field: "timestamp32k",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "1/32768 s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_gyroscope_data"
    },
    387: {
      0: {
        field: "min_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      1: {
        field: "max_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      2: {
        field: "avg_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      3: {
        field: "shot_count",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "projectile_type",
        type: "projectile_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "grain_weight",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 10,
        offset: 0,
        units: "gr"
      },
      6: {
        field: "standard_deviation",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "chrono_shot_session"
    },
    388: {
      0: {
        field: "shot_speed",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m/s"
      },
      1: {
        field: "shot_num",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "chrono_shot_data"
    },
    389: {
      0: {
        field: "data",
        type: "byte",
        baseType: "byte",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "data_size",
        type: "uint8",
        baseType: "uint8",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_configuration_data"
    },
    393: {
      0: {
        field: "depth",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "m"
      },
      1: {
        field: "time",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      2: {
        field: "enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      3: {
        field: "alarm_type",
        type: "dive_alarm_type",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "sound",
        type: "tone",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "dive_types",
        type: "sub_sport",
        baseType: "enum",
        array: true,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "id",
        type: "uint32",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "popup_enabled",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      8: {
        field: "trigger_on_descent",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      9: {
        field: "trigger_on_ascent",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      10: {
        field: "repeating",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      11: {
        field: "speed",
        type: "sint32",
        baseType: "sint32",
        array: false,
        scale: 1e3,
        offset: 0,
        units: "mps"
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "dive_apnea_alarm"
    },
    398: {
      0: {
        field: "local_timestamp",
        type: "local_date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      1: {
        field: "average_deviation",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      2: {
        field: "average7_day_deviation",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      4: {
        field: "nightly_value",
        type: "float32",
        baseType: "float32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "skin_temp_overnight"
    },
    409: {
      0: {
        field: "processing_interval",
        type: "uint16",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      1: {
        field: "value",
        type: "uint16",
        baseType: "uint16",
        array: true,
        scale: 1e3,
        offset: 0,
        units: "C"
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "s"
      },
      name: "hsa_wrist_temperature_data"
    },
    412: {
      0: {
        field: "start_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "seconds"
      },
      1: {
        field: "start_timezone_offset",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "minutes"
      },
      2: {
        field: "end_time",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: "seconds"
      },
      3: {
        field: "end_timezone_offset",
        type: "sint16",
        baseType: "sint16",
        array: false,
        scale: 1,
        offset: 0,
        units: "minutes"
      },
      4: {
        field: "feedback",
        type: "nap_period_feedback",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      5: {
        field: "is_deleted",
        type: "bool",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      6: {
        field: "source",
        type: "nap_source",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      7: {
        field: "update_timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "nap_event"
    },
    470: {
      0: {
        field: "severity",
        type: "sleep_disruption_severity",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      254: {
        field: "message_index",
        type: "message_index",
        baseType: "uint16",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "sleep_disruption_severity_period"
    },
    471: {
      0: {
        field: "severity",
        type: "sleep_disruption_severity",
        baseType: "enum",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      253: {
        field: "timestamp",
        type: "date_time",
        baseType: "uint32",
        array: false,
        scale: 1,
        offset: 0,
        units: ""
      },
      name: "sleep_disruption_overnight_severity"
    }
  };
  var PROFILE_TYPES = {
    activity: {
      0: "manual",
      1: "auto_multi_sport"
    },
    activity_class: {
      100: "level_max",
      127: "level",
      128: "athlete"
    },
    activity_level: {
      0: "low",
      1: "medium",
      2: "high"
    },
    activity_subtype: {
      0: "generic",
      1: "treadmill",
      2: "street",
      3: "trail",
      4: "track",
      5: "spin",
      6: "indoor_cycling",
      7: "road",
      8: "mountain",
      9: "downhill",
      10: "recumbent",
      11: "cyclocross",
      12: "hand_cycling",
      13: "track_cycling",
      14: "indoor_rowing",
      15: "elliptical",
      16: "stair_climbing",
      17: "lap_swimming",
      18: "open_water",
      254: "all"
    },
    activity_type: {
      0: "generic",
      1: "running",
      2: "cycling",
      3: "transition",
      4: "fitness_equipment",
      5: "swimming",
      6: "walking",
      8: "sedentary",
      254: "all"
    },
    analog_watchface_layout: {
      0: "minimal",
      1: "traditional",
      2: "modern"
    },
    ant_channel_id: {
      65535: "ant_device_number",
      16711680: "ant_device_type",
      251658240: "ant_transmission_type_lower_nibble",
      4026531840: "ant_extended_device_number_upper_nibble"
    },
    ant_network: {
      0: "public",
      1: "antplus",
      2: "antfs",
      3: "private"
    },
    antplus_device_type: {
      1: "antfs",
      11: "bike_power",
      12: "environment_sensor_legacy",
      15: "multi_sport_speed_distance",
      16: "control",
      17: "fitness_equipment",
      18: "blood_pressure",
      19: "geocache_node",
      20: "light_electric_vehicle",
      25: "env_sensor",
      26: "racquet",
      27: "control_hub",
      31: "muscle_oxygen",
      34: "shifting",
      35: "bike_light_main",
      36: "bike_light_shared",
      38: "exd",
      40: "bike_radar",
      46: "bike_aero",
      119: "weight_scale",
      120: "heart_rate",
      121: "bike_speed_cadence",
      122: "bike_cadence",
      123: "bike_speed",
      124: "stride_speed_distance"
    },
    attitude_stage: {
      0: "failed",
      1: "aligning",
      2: "degraded",
      3: "valid"
    },
    attitude_validity: {
      1: "track_angle_heading_valid",
      2: "pitch_valid",
      4: "roll_valid",
      8: "lateral_body_accel_valid",
      16: "normal_body_accel_valid",
      32: "turn_rate_valid",
      64: "hw_fail",
      128: "mag_invalid",
      256: "no_gps",
      512: "gps_invalid",
      1024: "solution_coasting",
      2048: "true_track_angle",
      4096: "magnetic_heading"
    },
    auto_activity_detect: {
      0: "none",
      1: "running",
      2: "cycling",
      4: "swimming",
      8: "walking",
      32: "elliptical",
      1024: "sedentary"
    },
    autolap_trigger: {
      0: "time",
      1: "distance",
      2: "position_start",
      3: "position_lap",
      4: "position_waypoint",
      5: "position_marked",
      6: "off",
      13: "auto_select"
    },
    autoscroll: {
      0: "none",
      1: "slow",
      2: "medium",
      3: "fast"
    },
    auto_sync_frequency: {
      0: "never",
      1: "occasionally",
      2: "frequent",
      3: "once_a_day",
      4: "remote"
    },
    backlight_mode: {
      0: "off",
      1: "manual",
      2: "key_and_messages",
      3: "auto_brightness",
      4: "smart_notifications",
      5: "key_and_messages_night",
      6: "key_and_messages_and_smart_notifications"
    },
    backlight_timeout: {
      0: "infinite"
    },
    banded_exercises_exercise_name: {
      1: "ab_twist",
      2: "back_extension",
      3: "bicycle_crunch",
      4: "calf_raises",
      5: "chest_press",
      6: "clam_shells",
      7: "curl",
      8: "deadbug",
      9: "deadlift",
      10: "donkey_kick",
      11: "external_rotation",
      12: "external_rotation_at90_degree_abduction",
      13: "face_pull",
      14: "fire_hydrant",
      15: "fly",
      16: "front_raise",
      17: "glute_bridge",
      18: "hamstring_curls",
      19: "high_plank_leg_lifts",
      20: "hip_extension",
      21: "internal_rotation",
      22: "jumping_jack",
      23: "kneeling_crunch",
      24: "lateral_band_walks",
      25: "lateral_raise",
      26: "latpull",
      27: "leg_abduction",
      28: "leg_adduction",
      29: "leg_extension",
      30: "lunge",
      31: "plank",
      32: "pull_apart",
      33: "push_ups",
      34: "reverse_crunch",
      35: "row",
      36: "shoulder_abduction",
      37: "shoulder_extension",
      38: "shoulder_external_rotation",
      39: "shoulder_flexion_to90_degrees",
      40: "side_plank_leg_lifts",
      41: "side_raise",
      42: "squat",
      43: "squat_to_press",
      44: "tricep_extension",
      45: "tricep_kickback",
      46: "upright_row",
      47: "wall_crawl_with_external_rotation",
      49: "lateral_raise_wheelchair",
      50: "triceps_extension_wheelchair",
      51: "chest_fly_incline_wheelchair",
      52: "chest_fly_decline_wheelchair",
      53: "pull_down_wheelchair",
      54: "straight_arm_pull_down_wheelchair",
      55: "curl_wheelchair",
      56: "overhead_curl_wheelchair",
      57: "face_pull_wheelchair",
      58: "around_the_world_wheelchair",
      59: "pull_apart_wheelchair",
      60: "side_curl_wheelchair",
      61: "overhead_press_wheelchair"
    },
    battery_status: {
      1: "new",
      2: "good",
      3: "ok",
      4: "low",
      5: "critical",
      6: "charging",
      7: "unknown"
    },
    battle_rope_exercise_name: {
      0: "alternating_figure_eight",
      1: "alternating_jump_wave",
      2: "alternating_kneeling_to_standing_wave",
      3: "alternating_lunge_wave",
      4: "alternating_squat_wave",
      5: "alternating_wave",
      6: "alternating_wave_with_lateral_shuffle",
      7: "clap_wave",
      8: "double_arm_figure_eight",
      9: "double_arm_side_to_side_snake",
      10: "double_arm_side_wave",
      11: "double_arm_slam",
      12: "double_arm_wave",
      13: "grappler_toss",
      14: "hip_toss",
      15: "in_and_out_wave",
      16: "inside_circle",
      17: "jumping_jacks",
      18: "outside_circle",
      19: "rainbow",
      20: "side_plank_wave",
      21: "sidewinder",
      22: "sitting_russian_twist",
      23: "snake_wave",
      24: "split_jack",
      25: "stage_coach",
      26: "ultimate_warrior",
      27: "upper_cuts"
    },
    bench_press_exercise_name: {
      0: "alternating_dumbbell_chest_press_on_swiss_ball",
      1: "barbell_bench_press",
      2: "barbell_board_bench_press",
      3: "barbell_floor_press",
      4: "close_grip_barbell_bench_press",
      5: "decline_dumbbell_bench_press",
      6: "dumbbell_bench_press",
      7: "dumbbell_floor_press",
      8: "incline_barbell_bench_press",
      9: "incline_dumbbell_bench_press",
      10: "incline_smith_machine_bench_press",
      11: "isometric_barbell_bench_press",
      12: "kettlebell_chest_press",
      13: "neutral_grip_dumbbell_bench_press",
      14: "neutral_grip_dumbbell_incline_bench_press",
      15: "one_arm_floor_press",
      16: "weighted_one_arm_floor_press",
      17: "partial_lockout",
      18: "reverse_grip_barbell_bench_press",
      19: "reverse_grip_incline_bench_press",
      20: "single_arm_cable_chest_press",
      21: "single_arm_dumbbell_bench_press",
      22: "smith_machine_bench_press",
      23: "swiss_ball_dumbbell_chest_press",
      24: "triple_stop_barbell_bench_press",
      25: "wide_grip_barbell_bench_press",
      26: "alternating_dumbbell_chest_press"
    },
    bike_exercise_name: {
      0: "bike",
      1: "ride",
      2: "sprint"
    },
    bike_light_beam_angle_mode: {
      0: "manual",
      1: "auto"
    },
    bike_light_network_config_type: {
      0: "auto",
      4: "individual",
      5: "high_visibility",
      6: "trail"
    },
    bike_outdoor_exercise_name: {
      0: "bike"
    },
    ble_device_type: {
      0: "connected_gps",
      1: "heart_rate",
      2: "bike_power",
      3: "bike_speed_cadence",
      4: "bike_speed",
      5: "bike_cadence",
      6: "footpod",
      7: "bike_trainer"
    },
    body_location: {
      0: "left_leg",
      1: "left_calf",
      2: "left_shin",
      3: "left_hamstring",
      4: "left_quad",
      5: "left_glute",
      6: "right_leg",
      7: "right_calf",
      8: "right_shin",
      9: "right_hamstring",
      10: "right_quad",
      11: "right_glute",
      12: "torso_back",
      13: "left_lower_back",
      14: "left_upper_back",
      15: "right_lower_back",
      16: "right_upper_back",
      17: "torso_front",
      18: "left_abdomen",
      19: "left_chest",
      20: "right_abdomen",
      21: "right_chest",
      22: "left_arm",
      23: "left_shoulder",
      24: "left_bicep",
      25: "left_tricep",
      26: "left_brachioradialis",
      27: "left_forearm_extensors",
      28: "right_arm",
      29: "right_shoulder",
      30: "right_bicep",
      31: "right_tricep",
      32: "right_brachioradialis",
      33: "right_forearm_extensors",
      34: "neck",
      35: "throat",
      36: "waist_mid_back",
      37: "waist_front",
      38: "waist_left",
      39: "waist_right"
    },
    bp_status: {
      0: "no_error",
      1: "error_incomplete_data",
      2: "error_no_measurement",
      3: "error_data_out_of_range",
      4: "error_irregular_heart_rate"
    },
    calf_raise_exercise_name: {
      0: "3_way_calf_raise",
      1: "3_way_weighted_calf_raise",
      2: "3_way_single_leg_calf_raise",
      3: "3_way_weighted_single_leg_calf_raise",
      4: "donkey_calf_raise",
      5: "weighted_donkey_calf_raise",
      6: "seated_calf_raise",
      7: "weighted_seated_calf_raise",
      8: "seated_dumbbell_toe_raise",
      9: "single_leg_bent_knee_calf_raise",
      10: "weighted_single_leg_bent_knee_calf_raise",
      11: "single_leg_decline_push_up",
      12: "single_leg_donkey_calf_raise",
      13: "weighted_single_leg_donkey_calf_raise",
      14: "single_leg_hip_raise_with_knee_hold",
      15: "single_leg_standing_calf_raise",
      16: "single_leg_standing_dumbbell_calf_raise",
      17: "standing_barbell_calf_raise",
      18: "standing_calf_raise",
      19: "weighted_standing_calf_raise",
      20: "standing_dumbbell_calf_raise"
    },
    camera_event_type: {
      0: "video_start",
      1: "video_split",
      2: "video_end",
      3: "photo_taken",
      4: "video_second_stream_start",
      5: "video_second_stream_split",
      6: "video_second_stream_end",
      7: "video_split_start",
      8: "video_second_stream_split_start",
      11: "video_pause",
      12: "video_second_stream_pause",
      13: "video_resume",
      14: "video_second_stream_resume"
    },
    camera_orientation_type: {
      0: "camera_orientation0",
      1: "camera_orientation90",
      2: "camera_orientation180",
      3: "camera_orientation270"
    },
    cardio_exercise_name: {
      0: "bob_and_weave_circle",
      1: "weighted_bob_and_weave_circle",
      2: "cardio_core_crawl",
      3: "weighted_cardio_core_crawl",
      4: "double_under",
      5: "weighted_double_under",
      6: "jump_rope",
      7: "weighted_jump_rope",
      8: "jump_rope_crossover",
      9: "weighted_jump_rope_crossover",
      10: "jump_rope_jog",
      11: "weighted_jump_rope_jog",
      12: "jumping_jacks",
      13: "weighted_jumping_jacks",
      14: "ski_moguls",
      15: "weighted_ski_moguls",
      16: "split_jacks",
      17: "weighted_split_jacks",
      18: "squat_jacks",
      19: "weighted_squat_jacks",
      20: "triple_under",
      21: "weighted_triple_under",
      22: "elliptical",
      23: "spinning",
      24: "pole_paddle_forward_wheelchair",
      25: "pole_paddle_backward_wheelchair",
      26: "pole_handcycle_forward_wheelchair",
      27: "pole_handcycle_backward_wheelchair",
      28: "pole_rainbow_wheelchair",
      29: "double_punch_forward_wheelchair",
      30: "double_punch_down_wheelchair",
      31: "double_punch_sideways_wheelchair",
      32: "double_punch_up_wheelchair",
      33: "sit_ski_wheelchair",
      34: "sitting_jacks_wheelchair",
      35: "punch_forward_wheelchair",
      36: "punch_down_wheelchair",
      37: "punch_sideways_wheelchair",
      38: "punch_up_wheelchair",
      39: "punch_bag_wheelchair",
      40: "pole_dd_ff_uu_wheelchair",
      41: "butterfly_arms_wheelchair",
      42: "punch"
    },
    carry_exercise_name: {
      0: "bar_holds",
      1: "farmers_walk",
      2: "farmers_walk_on_toes",
      3: "hex_dumbbell_hold",
      4: "overhead_carry",
      5: "dumbbell_waiter_carry",
      6: "farmers_carry_walk_lunge",
      7: "farmers_carry",
      8: "farmers_carry_on_toes"
    },
    ccr_setpoint_switch_mode: {
      0: "manual",
      1: "automatic"
    },
    checksum: {
      0: "clear",
      1: "ok"
    },
    chop_exercise_name: {
      0: "cable_pull_through",
      1: "cable_rotational_lift",
      2: "cable_woodchop",
      3: "cross_chop_to_knee",
      4: "weighted_cross_chop_to_knee",
      5: "dumbbell_chop",
      6: "half_kneeling_rotation",
      7: "weighted_half_kneeling_rotation",
      8: "half_kneeling_rotational_chop",
      9: "half_kneeling_rotational_reverse_chop",
      10: "half_kneeling_stability_chop",
      11: "half_kneeling_stability_reverse_chop",
      12: "kneeling_rotational_chop",
      13: "kneeling_rotational_reverse_chop",
      14: "kneeling_stability_chop",
      15: "kneeling_woodchopper",
      16: "medicine_ball_wood_chops",
      17: "power_squat_chops",
      18: "weighted_power_squat_chops",
      19: "standing_rotational_chop",
      20: "standing_split_rotational_chop",
      21: "standing_split_rotational_reverse_chop",
      22: "standing_stability_reverse_chop"
    },
    climb_pro_event: {
      0: "approach",
      1: "start",
      2: "complete"
    },
    comm_timeout_type: {
      0: "wildcard_pairing_timeout",
      1: "pairing_timeout",
      2: "connection_lost",
      3: "connection_timeout"
    },
    connectivity_capabilities: {
      1: "bluetooth",
      2: "bluetooth_le",
      4: "ant",
      8: "activity_upload",
      16: "course_download",
      32: "workout_download",
      64: "live_track",
      128: "weather_conditions",
      256: "weather_alerts",
      512: "gps_ephemeris_download",
      1024: "explicit_archive",
      2048: "setup_incomplete",
      4096: "continue_sync_after_software_update",
      8192: "connect_iq_app_download",
      16384: "golf_course_download",
      32768: "device_initiates_sync",
      65536: "connect_iq_watch_app_download",
      131072: "connect_iq_widget_download",
      262144: "connect_iq_watch_face_download",
      524288: "connect_iq_data_field_download",
      1048576: "connect_iq_app_managment",
      2097152: "swing_sensor",
      4194304: "swing_sensor_remote",
      8388608: "incident_detection",
      16777216: "audio_prompts",
      33554432: "wifi_verification",
      67108864: "true_up",
      134217728: "find_my_watch",
      268435456: "remote_manual_sync",
      536870912: "live_track_auto_start",
      1073741824: "live_track_messaging",
      2147483648: "instant_input"
    },
    core_exercise_name: {
      0: "abs_jabs",
      1: "weighted_abs_jabs",
      2: "alternating_plate_reach",
      3: "barbell_rollout",
      4: "weighted_barbell_rollout",
      5: "body_bar_oblique_twist",
      6: "cable_core_press",
      7: "cable_side_bend",
      8: "side_bend",
      9: "weighted_side_bend",
      10: "crescent_circle",
      11: "weighted_crescent_circle",
      12: "cycling_russian_twist",
      13: "weighted_cycling_russian_twist",
      14: "elevated_feet_russian_twist",
      15: "weighted_elevated_feet_russian_twist",
      16: "half_turkish_get_up",
      17: "kettlebell_windmill",
      18: "kneeling_ab_wheel",
      19: "weighted_kneeling_ab_wheel",
      20: "modified_front_lever",
      21: "open_knee_tucks",
      22: "weighted_open_knee_tucks",
      23: "side_abs_leg_lift",
      24: "weighted_side_abs_leg_lift",
      25: "swiss_ball_jackknife",
      26: "weighted_swiss_ball_jackknife",
      27: "swiss_ball_pike",
      28: "weighted_swiss_ball_pike",
      29: "swiss_ball_rollout",
      30: "weighted_swiss_ball_rollout",
      31: "triangle_hip_press",
      32: "weighted_triangle_hip_press",
      33: "trx_suspended_jackknife",
      34: "weighted_trx_suspended_jackknife",
      35: "u_boat",
      36: "weighted_u_boat",
      37: "windmill_switches",
      38: "weighted_windmill_switches",
      39: "alternating_slide_out",
      40: "weighted_alternating_slide_out",
      41: "ghd_back_extensions",
      42: "weighted_ghd_back_extensions",
      43: "overhead_walk",
      44: "inchworm",
      45: "weighted_modified_front_lever",
      46: "russian_twist",
      47: "abdominal_leg_rotations",
      48: "arm_and_leg_extension_on_knees",
      49: "bicycle",
      50: "bicep_curl_with_leg_extension",
      51: "cat_cow",
      52: "corkscrew",
      53: "criss_cross",
      54: "criss_cross_with_ball",
      55: "double_leg_stretch",
      56: "knee_folds",
      57: "lower_lift",
      58: "neck_pull",
      59: "pelvic_clocks",
      60: "roll_over",
      61: "roll_up",
      62: "rolling",
      63: "rowing1",
      64: "rowing2",
      65: "scissors",
      66: "single_leg_circles",
      67: "single_leg_stretch",
      68: "snake_twist1_and2",
      69: "swan",
      70: "swimming",
      71: "teaser",
      72: "the_hundred",
      73: "bicep_curl_with_leg_extension_with_weights",
      75: "hanging_l_sit",
      77: "lower_lift_with_weights",
      79: "ring_l_sit",
      80: "rowing1_with_weights",
      81: "rowing2_with_weights",
      82: "scissors_with_weights",
      83: "single_leg_stretch_with_weights",
      84: "toes_to_elbows",
      85: "weighted_criss_cross",
      86: "weighted_double_leg_stretch",
      87: "weighted_the_hundred",
      88: "l_sit",
      89: "turkish_get_up",
      90: "weighted_ring_l_sit",
      91: "weighted_hanging_l_sit",
      92: "weighted_l_sit",
      93: "side_bend_low_wheelchair",
      94: "side_bend_mid_wheelchair",
      95: "side_bend_high_wheelchair",
      96: "seated_side_bend"
    },
    course_capabilities: {
      1: "processed",
      2: "valid",
      4: "time",
      8: "distance",
      16: "position",
      32: "heart_rate",
      64: "power",
      128: "cadence",
      256: "training",
      512: "navigation",
      1024: "bikeway",
      4096: "aviation"
    },
    course_point: FIT_PROFILE_COURSE_POINTS,
    crunch_exercise_name: {
      0: "bicycle_crunch",
      1: "cable_crunch",
      2: "circular_arm_crunch",
      3: "crossed_arms_crunch",
      4: "weighted_crossed_arms_crunch",
      5: "cross_leg_reverse_crunch",
      6: "weighted_cross_leg_reverse_crunch",
      7: "crunch_chop",
      8: "weighted_crunch_chop",
      9: "double_crunch",
      10: "weighted_double_crunch",
      11: "elbow_to_knee_crunch",
      12: "weighted_elbow_to_knee_crunch",
      13: "flutter_kicks",
      14: "weighted_flutter_kicks",
      15: "foam_roller_reverse_crunch_on_bench",
      16: "weighted_foam_roller_reverse_crunch_on_bench",
      17: "foam_roller_reverse_crunch_with_dumbbell",
      18: "foam_roller_reverse_crunch_with_medicine_ball",
      19: "frog_press",
      20: "hanging_knee_raise_oblique_crunch",
      21: "weighted_hanging_knee_raise_oblique_crunch",
      22: "hip_crossover",
      23: "weighted_hip_crossover",
      24: "hollow_rock",
      25: "weighted_hollow_rock",
      26: "incline_reverse_crunch",
      27: "weighted_incline_reverse_crunch",
      28: "kneeling_cable_crunch",
      29: "kneeling_cross_crunch",
      30: "weighted_kneeling_cross_crunch",
      31: "kneeling_oblique_cable_crunch",
      32: "knees_to_elbow",
      33: "leg_extensions",
      34: "weighted_leg_extensions",
      35: "leg_levers",
      36: "mcgill_curl_up",
      37: "weighted_mcgill_curl_up",
      38: "modified_pilates_roll_up_with_ball",
      39: "weighted_modified_pilates_roll_up_with_ball",
      40: "pilates_crunch",
      41: "weighted_pilates_crunch",
      42: "pilates_roll_up_with_ball",
      43: "weighted_pilates_roll_up_with_ball",
      44: "raised_legs_crunch",
      45: "weighted_raised_legs_crunch",
      46: "reverse_crunch",
      47: "weighted_reverse_crunch",
      48: "reverse_crunch_on_a_bench",
      49: "weighted_reverse_crunch_on_a_bench",
      50: "reverse_curl_and_lift",
      51: "weighted_reverse_curl_and_lift",
      52: "rotational_lift",
      53: "weighted_rotational_lift",
      54: "seated_alternating_reverse_crunch",
      55: "weighted_seated_alternating_reverse_crunch",
      56: "seated_leg_u",
      57: "weighted_seated_leg_u",
      58: "side_to_side_crunch_and_weave",
      59: "weighted_side_to_side_crunch_and_weave",
      60: "single_leg_reverse_crunch",
      61: "weighted_single_leg_reverse_crunch",
      62: "skater_crunch_cross",
      63: "weighted_skater_crunch_cross",
      64: "standing_cable_crunch",
      65: "standing_side_crunch",
      66: "step_climb",
      67: "weighted_step_climb",
      68: "swiss_ball_crunch",
      69: "swiss_ball_reverse_crunch",
      70: "weighted_swiss_ball_reverse_crunch",
      71: "swiss_ball_russian_twist",
      72: "weighted_swiss_ball_russian_twist",
      73: "swiss_ball_side_crunch",
      74: "weighted_swiss_ball_side_crunch",
      75: "thoracic_crunches_on_foam_roller",
      76: "weighted_thoracic_crunches_on_foam_roller",
      77: "triceps_crunch",
      78: "weighted_bicycle_crunch",
      79: "weighted_crunch",
      80: "weighted_swiss_ball_crunch",
      81: "toes_to_bar",
      82: "weighted_toes_to_bar",
      83: "crunch",
      84: "straight_leg_crunch_with_ball",
      86: "leg_climb_crunch"
    },
    curl_exercise_name: {
      0: "alternating_dumbbell_biceps_curl",
      1: "alternating_dumbbell_biceps_curl_on_swiss_ball",
      2: "alternating_incline_dumbbell_biceps_curl",
      3: "barbell_biceps_curl",
      4: "barbell_reverse_wrist_curl",
      5: "barbell_wrist_curl",
      6: "behind_the_back_barbell_reverse_wrist_curl",
      7: "behind_the_back_one_arm_cable_curl",
      8: "cable_biceps_curl",
      9: "cable_hammer_curl",
      10: "cheating_barbell_biceps_curl",
      11: "close_grip_ez_bar_biceps_curl",
      12: "cross_body_dumbbell_hammer_curl",
      13: "dead_hang_biceps_curl",
      14: "decline_hammer_curl",
      15: "dumbbell_biceps_curl_with_static_hold",
      16: "dumbbell_hammer_curl",
      17: "dumbbell_reverse_wrist_curl",
      18: "dumbbell_wrist_curl",
      19: "ez_bar_preacher_curl",
      20: "forward_bend_biceps_curl",
      21: "hammer_curl_to_press",
      22: "incline_dumbbell_biceps_curl",
      23: "incline_offset_thumb_dumbbell_curl",
      24: "kettlebell_biceps_curl",
      25: "lying_concentration_cable_curl",
      26: "one_arm_preacher_curl",
      27: "plate_pinch_curl",
      28: "preacher_curl_with_cable",
      29: "reverse_ez_bar_curl",
      30: "reverse_grip_wrist_curl",
      31: "reverse_grip_barbell_biceps_curl",
      32: "seated_alternating_dumbbell_biceps_curl",
      33: "seated_dumbbell_biceps_curl",
      34: "seated_reverse_dumbbell_curl",
      35: "split_stance_offset_pinky_dumbbell_curl",
      36: "standing_alternating_dumbbell_curls",
      37: "standing_dumbbell_biceps_curl",
      38: "standing_ez_bar_biceps_curl",
      39: "static_curl",
      40: "swiss_ball_dumbbell_overhead_triceps_extension",
      41: "swiss_ball_ez_bar_preacher_curl",
      42: "twisting_standing_dumbbell_biceps_curl",
      43: "wide_grip_ez_bar_biceps_curl",
      44: "one_arm_concentration_curl",
      45: "standing_zottman_biceps_curl",
      46: "dumbbell_biceps_curl",
      47: "drag_curl_wheelchair",
      48: "dumbbell_biceps_curl_wheelchair",
      49: "bottle_curl",
      50: "seated_bottle_curl"
    },
    date_mode: {
      0: "day_month",
      1: "month_day"
    },
    date_time: {
      268435456: "min"
    },
    day_of_week: {
      0: "sunday",
      1: "monday",
      2: "tuesday",
      3: "wednesday",
      4: "thursday",
      5: "friday",
      6: "saturday"
    },
    deadlift_exercise_name: {
      0: "barbell_deadlift",
      1: "barbell_straight_leg_deadlift",
      2: "dumbbell_deadlift",
      3: "dumbbell_single_leg_deadlift_to_row",
      4: "dumbbell_straight_leg_deadlift",
      5: "kettlebell_floor_to_shelf",
      6: "one_arm_one_leg_deadlift",
      7: "rack_pull",
      8: "rotational_dumbbell_straight_leg_deadlift",
      9: "single_arm_deadlift",
      10: "single_leg_barbell_deadlift",
      11: "single_leg_barbell_straight_leg_deadlift",
      12: "single_leg_deadlift_with_barbell",
      13: "single_leg_rdl_circuit",
      14: "single_leg_romanian_deadlift_with_dumbbell",
      15: "sumo_deadlift",
      16: "sumo_deadlift_high_pull",
      17: "trap_bar_deadlift",
      18: "wide_grip_barbell_deadlift",
      20: "kettlebell_deadlift",
      21: "kettlebell_sumo_deadlift",
      23: "romanian_deadlift",
      24: "single_leg_romanian_deadlift_circuit",
      25: "straight_leg_deadlift"
    },
    device_index: {
      0: "creator"
    },
    digital_watchface_layout: {
      0: "traditional",
      1: "modern",
      2: "bold"
    },
    display_heart: {
      0: "bpm",
      1: "max",
      2: "reserve"
    },
    display_measure: {
      0: "metric",
      1: "statute",
      2: "nautical"
    },
    display_orientation: {
      0: "auto",
      1: "portrait",
      2: "landscape",
      3: "portrait_flipped",
      4: "landscape_flipped"
    },
    display_position: {
      0: "degree",
      1: "degree_minute",
      2: "degree_minute_second",
      3: "austrian_grid",
      4: "british_grid",
      5: "dutch_grid",
      6: "hungarian_grid",
      7: "finnish_grid",
      8: "german_grid",
      9: "icelandic_grid",
      10: "indonesian_equatorial",
      11: "indonesian_irian",
      12: "indonesian_southern",
      13: "india_zone0",
      14: "india_zone_ia",
      15: "india_zone_ib",
      16: "india_zone_iia",
      17: "india_zone_iib",
      18: "india_zone_iiia",
      19: "india_zone_iiib",
      20: "india_zone_iva",
      21: "india_zone_ivb",
      22: "irish_transverse",
      23: "irish_grid",
      24: "loran",
      25: "maidenhead_grid",
      26: "mgrs_grid",
      27: "new_zealand_grid",
      28: "new_zealand_transverse",
      29: "qatar_grid",
      30: "modified_swedish_grid",
      31: "swedish_grid",
      32: "south_african_grid",
      33: "swiss_grid",
      34: "taiwan_grid",
      35: "united_states_grid",
      36: "utm_ups_grid",
      37: "west_malayan",
      38: "borneo_rso",
      39: "estonian_grid",
      40: "latvian_grid",
      41: "swedish_ref99_grid"
    },
    display_power: {
      0: "watts",
      1: "percent_ftp"
    },
    dive_alarm_type: {
      0: "depth",
      1: "time",
      2: "speed"
    },
    dive_alert: {
      0: "ndl_reached",
      1: "gas_switch_prompted",
      2: "near_surface",
      3: "approaching_ndl",
      4: "po2_warn",
      5: "po2_crit_high",
      6: "po2_crit_low",
      7: "time_alert",
      8: "depth_alert",
      9: "deco_ceiling_broken",
      10: "deco_complete",
      11: "safety_stop_broken",
      12: "safety_stop_complete",
      13: "cns_warning",
      14: "cns_critical",
      15: "otu_warning",
      16: "otu_critical",
      17: "ascent_critical",
      18: "alert_dismissed_by_key",
      19: "alert_dismissed_by_timeout",
      20: "battery_low",
      21: "battery_critical",
      22: "safety_stop_started",
      23: "approaching_first_deco_stop",
      24: "setpoint_switch_auto_low",
      25: "setpoint_switch_auto_high",
      26: "setpoint_switch_manual_low",
      27: "setpoint_switch_manual_high",
      28: "auto_setpoint_switch_ignored",
      29: "switched_to_open_circuit",
      30: "switched_to_closed_circuit",
      32: "tank_battery_low",
      33: "po2_ccr_dil_low",
      34: "deco_stop_cleared",
      35: "apnea_neutral_buoyancy",
      36: "apnea_target_depth",
      37: "apnea_surface",
      38: "apnea_high_speed",
      39: "apnea_low_speed"
    },
    dive_backlight_mode: {
      0: "at_depth",
      1: "always_on"
    },
    dive_gas_mode: {
      0: "open_circuit",
      1: "closed_circuit_diluent"
    },
    dive_gas_status: {
      0: "disabled",
      1: "enabled",
      2: "backup_only"
    },
    elliptical_exercise_name: {
      0: "elliptical"
    },
    event: {
      0: "timer",
      3: "workout",
      4: "workout_step",
      5: "power_down",
      6: "power_up",
      7: "off_course",
      8: "session",
      9: "lap",
      10: "course_point",
      11: "battery",
      12: "virtual_partner_pace",
      13: "hr_high_alert",
      14: "hr_low_alert",
      15: "speed_high_alert",
      16: "speed_low_alert",
      17: "cad_high_alert",
      18: "cad_low_alert",
      19: "power_high_alert",
      20: "power_low_alert",
      21: "recovery_hr",
      22: "battery_low",
      23: "time_duration_alert",
      24: "distance_duration_alert",
      25: "calorie_duration_alert",
      26: "activity",
      27: "fitness_equipment",
      28: "length",
      32: "user_marker",
      33: "sport_point",
      36: "calibration",
      42: "front_gear_change",
      43: "rear_gear_change",
      44: "rider_position_change",
      45: "elev_high_alert",
      46: "elev_low_alert",
      47: "comm_timeout",
      54: "auto_activity_detect",
      56: "dive_alert",
      57: "dive_gas_switched",
      71: "tank_pressure_reserve",
      72: "tank_pressure_critical",
      73: "tank_lost",
      75: "radar_threat_alert",
      76: "tank_battery_low",
      81: "tank_pod_connected",
      82: "tank_pod_disconnected"
    },
    event_type: {
      0: "start",
      1: "stop",
      2: "consecutive_depreciated",
      3: "marker",
      4: "stop_all",
      5: "begin_depreciated",
      6: "end_depreciated",
      7: "end_all_depreciated",
      8: "stop_disable",
      9: "stop_disable_all"
    },
    exd_data_units: {
      0: "no_units",
      1: "laps",
      2: "miles_per_hour",
      3: "kilometers_per_hour",
      4: "feet_per_hour",
      5: "meters_per_hour",
      6: "degrees_celsius",
      7: "degrees_farenheit",
      8: "zone",
      9: "gear",
      10: "rpm",
      11: "bpm",
      12: "degrees",
      13: "millimeters",
      14: "meters",
      15: "kilometers",
      16: "feet",
      17: "yards",
      18: "kilofeet",
      19: "miles",
      20: "time",
      21: "enum_turn_type",
      22: "percent",
      23: "watts",
      24: "watts_per_kilogram",
      25: "enum_battery_status",
      26: "enum_bike_light_beam_angle_mode",
      27: "enum_bike_light_battery_status",
      28: "enum_bike_light_network_config_type",
      29: "lights",
      30: "seconds",
      31: "minutes",
      32: "hours",
      33: "calories",
      34: "kilojoules",
      35: "milliseconds",
      36: "second_per_mile",
      37: "second_per_kilometer",
      38: "centimeter",
      39: "enum_course_point",
      40: "bradians",
      41: "enum_sport",
      42: "inches_hg",
      43: "mm_hg",
      44: "mbars",
      45: "hecto_pascals",
      46: "feet_per_min",
      47: "meters_per_min",
      48: "meters_per_sec",
      49: "eight_cardinal"
    },
    exd_descriptors: {
      0: "bike_light_battery_status",
      1: "beam_angle_status",
      2: "batery_level",
      3: "light_network_mode",
      4: "number_lights_connected",
      5: "cadence",
      6: "distance",
      7: "estimated_time_of_arrival",
      8: "heading",
      9: "time",
      10: "battery_level",
      11: "trainer_resistance",
      12: "trainer_target_power",
      13: "time_seated",
      14: "time_standing",
      15: "elevation",
      16: "grade",
      17: "ascent",
      18: "descent",
      19: "vertical_speed",
      20: "di2_battery_level",
      21: "front_gear",
      22: "rear_gear",
      23: "gear_ratio",
      24: "heart_rate",
      25: "heart_rate_zone",
      26: "time_in_heart_rate_zone",
      27: "heart_rate_reserve",
      28: "calories",
      29: "gps_accuracy",
      30: "gps_signal_strength",
      31: "temperature",
      32: "time_of_day",
      33: "balance",
      34: "pedal_smoothness",
      35: "power",
      36: "functional_threshold_power",
      37: "intensity_factor",
      38: "work",
      39: "power_ratio",
      40: "normalized_power",
      41: "training_stress_score",
      42: "time_on_zone",
      43: "speed",
      44: "laps",
      45: "reps",
      46: "workout_step",
      47: "course_distance",
      48: "navigation_distance",
      49: "course_estimated_time_of_arrival",
      50: "navigation_estimated_time_of_arrival",
      51: "course_time",
      52: "navigation_time",
      53: "course_heading",
      54: "navigation_heading",
      55: "power_zone",
      56: "torque_effectiveness",
      57: "timer_time",
      58: "power_weight_ratio",
      59: "left_platform_center_offset",
      60: "right_platform_center_offset",
      61: "left_power_phase_start_angle",
      62: "right_power_phase_start_angle",
      63: "left_power_phase_finish_angle",
      64: "right_power_phase_finish_angle",
      65: "gears",
      66: "pace",
      67: "training_effect",
      68: "vertical_oscillation",
      69: "vertical_ratio",
      70: "ground_contact_time",
      71: "left_ground_contact_time_balance",
      72: "right_ground_contact_time_balance",
      73: "stride_length",
      74: "running_cadence",
      75: "performance_condition",
      76: "course_type",
      77: "time_in_power_zone",
      78: "navigation_turn",
      79: "course_location",
      80: "navigation_location",
      81: "compass",
      82: "gear_combo",
      83: "muscle_oxygen",
      84: "icon",
      85: "compass_heading",
      86: "gps_heading",
      87: "gps_elevation",
      88: "anaerobic_training_effect",
      89: "course",
      90: "off_course",
      91: "glide_ratio",
      92: "vertical_distance",
      93: "vmg",
      94: "ambient_pressure",
      95: "pressure",
      96: "vam"
    },
    exd_display_type: {
      0: "numerical",
      1: "simple",
      2: "graph",
      3: "bar",
      4: "circle_graph",
      5: "virtual_partner",
      6: "balance",
      7: "string_list",
      8: "string",
      9: "simple_dynamic_icon",
      10: "gauge"
    },
    exd_layout: {
      0: "full_screen",
      1: "half_vertical",
      2: "half_horizontal",
      3: "half_vertical_right_split",
      4: "half_horizontal_bottom_split",
      5: "full_quarter_split",
      6: "half_vertical_left_split",
      7: "half_horizontal_top_split",
      8: "dynamic"
    },
    exd_qualifiers: {
      0: "no_qualifier",
      1: "instantaneous",
      2: "average",
      3: "lap",
      4: "maximum",
      5: "maximum_average",
      6: "maximum_lap",
      7: "last_lap",
      8: "average_lap",
      9: "to_destination",
      10: "to_go",
      11: "to_next",
      12: "next_course_point",
      13: "total",
      14: "three_second_average",
      15: "ten_second_average",
      16: "thirty_second_average",
      17: "percent_maximum",
      18: "percent_maximum_average",
      19: "lap_percent_maximum",
      20: "elapsed",
      21: "sunrise",
      22: "sunset",
      23: "compared_to_virtual_partner",
      24: "maximum24h",
      25: "minimum24h",
      26: "minimum",
      27: "first",
      28: "second",
      29: "third",
      30: "shifter",
      31: "last_sport",
      32: "moving",
      33: "stopped",
      34: "estimated_total",
      242: "zone9",
      243: "zone8",
      244: "zone7",
      245: "zone6",
      246: "zone5",
      247: "zone4",
      248: "zone3",
      249: "zone2",
      250: "zone1"
    },
    exercise_category: {
      0: "bench_press",
      1: "calf_raise",
      2: "cardio",
      3: "carry",
      4: "chop",
      5: "core",
      6: "crunch",
      7: "curl",
      8: "deadlift",
      9: "flye",
      10: "hip_raise",
      11: "hip_stability",
      12: "hip_swing",
      13: "hyperextension",
      14: "lateral_raise",
      15: "leg_curl",
      16: "leg_raise",
      17: "lunge",
      18: "olympic_lift",
      19: "plank",
      20: "plyo",
      21: "pull_up",
      22: "push_up",
      23: "row",
      24: "shoulder_press",
      25: "shoulder_stability",
      26: "shrug",
      27: "sit_up",
      28: "squat",
      29: "total_body",
      30: "triceps_extension",
      31: "warm_up",
      32: "run",
      33: "bike",
      34: "cardio_sensors",
      35: "move",
      36: "pose",
      37: "banded_exercises",
      38: "battle_rope",
      39: "elliptical",
      40: "floor_climb",
      41: "indoor_bike",
      42: "indoor_row",
      43: "ladder",
      44: "sandbag",
      45: "sled",
      46: "sledge_hammer",
      47: "stair_stepper",
      49: "suspension",
      50: "tire",
      52: "run_indoor",
      53: "bike_outdoor",
      65534: "unknown"
    },
    favero_product: {
      10: "assioma_uno",
      12: "assioma_duo"
    },
    file: {
      1: "device",
      2: "settings",
      3: "sport",
      4: "activity",
      5: "workout",
      6: "course",
      7: "schedules",
      9: "weight",
      10: "totals",
      11: "goals",
      14: "blood_pressure",
      15: "monitoring_a",
      20: "activity_summary",
      28: "monitoring_daily",
      32: "monitoring_b",
      34: "segment",
      35: "segment_list",
      40: "exd_configuration",
      247: "mfg_range_min",
      254: "mfg_range_max"
    },
    file_flags: {
      2: "read",
      4: "write",
      8: "erase"
    },
    fit_base_type: {
      0: "enum",
      1: "sint8",
      2: "uint8",
      7: "string",
      10: "uint8z",
      13: "byte",
      131: "sint16",
      132: "uint16",
      133: "sint32",
      134: "uint32",
      136: "float32",
      137: "float64",
      139: "uint16z",
      140: "uint32z",
      142: "sint64",
      143: "uint64",
      144: "uint64z"
    },
    fit_base_unit: {
      0: "other",
      1: "kilogram",
      2: "pound"
    },
    fitness_equipment_state: {
      0: "ready",
      1: "in_use",
      2: "paused",
      3: "unknown"
    },
    floor_climb_exercise_name: {
      0: "floor_climb"
    },
    flye_exercise_name: {
      0: "cable_crossover",
      1: "decline_dumbbell_flye",
      2: "dumbbell_flye",
      3: "incline_dumbbell_flye",
      4: "kettlebell_flye",
      5: "kneeling_rear_flye",
      6: "single_arm_standing_cable_reverse_flye",
      7: "swiss_ball_dumbbell_flye",
      8: "arm_rotations",
      9: "hug_a_tree",
      10: "face_down_incline_reverse_flye",
      11: "incline_reverse_flye",
      12: "rear_delt_fly_wheelchair"
    },
    garmin_product: FIT_PROFILE_GARMIN_PRODUCTS,
    gas_consumption_rate_type: {
      0: "pressure_sac",
      1: "volume_sac",
      2: "rmv"
    },
    gender: {
      0: "female",
      1: "male"
    },
    goal: {
      0: "time",
      1: "distance",
      2: "calories",
      3: "frequency",
      4: "steps",
      5: "ascent",
      6: "active_minutes"
    },
    goal_recurrence: {
      0: "off",
      1: "daily",
      2: "weekly",
      3: "monthly",
      4: "yearly",
      5: "custom"
    },
    goal_source: {
      0: "auto",
      1: "community",
      2: "user"
    },
    hip_raise_exercise_name: {
      0: "barbell_hip_thrust_on_floor",
      1: "barbell_hip_thrust_with_bench",
      2: "bent_knee_swiss_ball_reverse_hip_raise",
      3: "weighted_bent_knee_swiss_ball_reverse_hip_raise",
      4: "bridge_with_leg_extension",
      5: "weighted_bridge_with_leg_extension",
      6: "clam_bridge",
      7: "front_kick_tabletop",
      8: "weighted_front_kick_tabletop",
      9: "hip_extension_and_cross",
      10: "weighted_hip_extension_and_cross",
      11: "hip_raise",
      12: "weighted_hip_raise",
      13: "hip_raise_with_feet_on_swiss_ball",
      14: "weighted_hip_raise_with_feet_on_swiss_ball",
      15: "hip_raise_with_head_on_bosu_ball",
      16: "weighted_hip_raise_with_head_on_bosu_ball",
      17: "hip_raise_with_head_on_swiss_ball",
      18: "weighted_hip_raise_with_head_on_swiss_ball",
      19: "hip_raise_with_knee_squeeze",
      20: "weighted_hip_raise_with_knee_squeeze",
      21: "incline_rear_leg_extension",
      22: "weighted_incline_rear_leg_extension",
      23: "kettlebell_swing",
      24: "marching_hip_raise",
      25: "weighted_marching_hip_raise",
      26: "marching_hip_raise_with_feet_on_a_swiss_ball",
      27: "weighted_marching_hip_raise_with_feet_on_a_swiss_ball",
      28: "reverse_hip_raise",
      29: "weighted_reverse_hip_raise",
      30: "single_leg_hip_raise",
      31: "weighted_single_leg_hip_raise",
      32: "single_leg_hip_raise_with_foot_on_bench",
      33: "weighted_single_leg_hip_raise_with_foot_on_bench",
      34: "single_leg_hip_raise_with_foot_on_bosu_ball",
      35: "weighted_single_leg_hip_raise_with_foot_on_bosu_ball",
      36: "single_leg_hip_raise_with_foot_on_foam_roller",
      37: "weighted_single_leg_hip_raise_with_foot_on_foam_roller",
      38: "single_leg_hip_raise_with_foot_on_medicine_ball",
      39: "weighted_single_leg_hip_raise_with_foot_on_medicine_ball",
      40: "single_leg_hip_raise_with_head_on_bosu_ball",
      41: "weighted_single_leg_hip_raise_with_head_on_bosu_ball",
      42: "weighted_clam_bridge",
      43: "single_leg_swiss_ball_hip_raise_and_leg_curl",
      44: "clams",
      45: "inner_thigh_circles",
      46: "inner_thigh_side_lift",
      47: "leg_circles",
      48: "leg_lift",
      49: "leg_lift_in_external_rotation"
    },
    hip_stability_exercise_name: {
      0: "band_side_lying_leg_raise",
      1: "dead_bug",
      2: "weighted_dead_bug",
      3: "external_hip_raise",
      4: "weighted_external_hip_raise",
      5: "fire_hydrant_kicks",
      6: "weighted_fire_hydrant_kicks",
      7: "hip_circles",
      8: "weighted_hip_circles",
      9: "inner_thigh_lift",
      10: "weighted_inner_thigh_lift",
      11: "lateral_walks_with_band_at_ankles",
      12: "pretzel_side_kick",
      13: "weighted_pretzel_side_kick",
      14: "prone_hip_internal_rotation",
      15: "weighted_prone_hip_internal_rotation",
      16: "quadruped",
      17: "quadruped_hip_extension",
      18: "weighted_quadruped_hip_extension",
      19: "quadruped_with_leg_lift",
      20: "weighted_quadruped_with_leg_lift",
      21: "side_lying_leg_raise",
      22: "weighted_side_lying_leg_raise",
      23: "sliding_hip_adduction",
      24: "weighted_sliding_hip_adduction",
      25: "standing_adduction",
      26: "weighted_standing_adduction",
      27: "standing_cable_hip_abduction",
      28: "standing_hip_abduction",
      29: "weighted_standing_hip_abduction",
      30: "standing_rear_leg_raise",
      31: "weighted_standing_rear_leg_raise",
      32: "supine_hip_internal_rotation",
      33: "weighted_supine_hip_internal_rotation",
      34: "lying_abduction_stretch"
    },
    hip_swing_exercise_name: {
      0: "single_arm_kettlebell_swing",
      1: "single_arm_dumbbell_swing",
      2: "step_out_swing",
      3: "one_arm_swing"
    },
    hr_type: {
      0: "normal",
      1: "irregular"
    },
    hrv_status: {
      0: "none",
      1: "poor",
      2: "low",
      3: "unbalanced",
      4: "balanced"
    },
    hr_zone_calc: {
      0: "custom",
      1: "percent_max_hr",
      2: "percent_hrr",
      3: "percent_lthr"
    },
    hyperextension_exercise_name: {
      0: "back_extension_with_opposite_arm_and_leg_reach",
      1: "weighted_back_extension_with_opposite_arm_and_leg_reach",
      2: "base_rotations",
      3: "weighted_base_rotations",
      4: "bent_knee_reverse_hyperextension",
      5: "weighted_bent_knee_reverse_hyperextension",
      6: "hollow_hold_and_roll",
      7: "weighted_hollow_hold_and_roll",
      8: "kicks",
      9: "weighted_kicks",
      10: "knee_raises",
      11: "weighted_knee_raises",
      12: "kneeling_superman",
      13: "weighted_kneeling_superman",
      14: "lat_pull_down_with_row",
      15: "medicine_ball_deadlift_to_reach",
      16: "one_arm_one_leg_row",
      17: "one_arm_row_with_band",
      18: "overhead_lunge_with_medicine_ball",
      19: "plank_knee_tucks",
      20: "weighted_plank_knee_tucks",
      21: "side_step",
      22: "weighted_side_step",
      23: "single_leg_back_extension",
      24: "weighted_single_leg_back_extension",
      25: "spine_extension",
      26: "weighted_spine_extension",
      27: "static_back_extension",
      28: "weighted_static_back_extension",
      29: "superman_from_floor",
      30: "weighted_superman_from_floor",
      31: "swiss_ball_back_extension",
      32: "weighted_swiss_ball_back_extension",
      33: "swiss_ball_hyperextension",
      34: "weighted_swiss_ball_hyperextension",
      35: "swiss_ball_opposite_arm_and_leg_lift",
      36: "weighted_swiss_ball_opposite_arm_and_leg_lift",
      37: "superman_on_swiss_ball",
      38: "cobra",
      39: "supine_floor_barre"
    },
    indoor_bike_exercise_name: {
      0: "air_bike",
      1: "assault_bike",
      3: "stationary_bike"
    },
    indoor_row_exercise_name: {
      0: "rowing_machine"
    },
    intensity: {
      0: "active",
      1: "rest",
      2: "warmup",
      3: "cooldown",
      4: "recovery",
      5: "interval",
      6: "other"
    },
    ladder_exercise_name: {
      0: "agility",
      1: "speed"
    },
    language: {
      0: "english",
      1: "french",
      2: "italian",
      3: "german",
      4: "spanish",
      5: "croatian",
      6: "czech",
      7: "danish",
      8: "dutch",
      9: "finnish",
      10: "greek",
      11: "hungarian",
      12: "norwegian",
      13: "polish",
      14: "portuguese",
      15: "slovakian",
      16: "slovenian",
      17: "swedish",
      18: "russian",
      19: "turkish",
      20: "latvian",
      21: "ukrainian",
      22: "arabic",
      23: "farsi",
      24: "bulgarian",
      25: "romanian",
      26: "chinese",
      27: "japanese",
      28: "korean",
      29: "taiwanese",
      30: "thai",
      31: "hebrew",
      32: "brazilian_portuguese",
      33: "indonesian",
      34: "malaysian",
      35: "vietnamese",
      36: "burmese",
      37: "mongolian",
      254: "custom"
    },
    language_bits0: {
      1: "english",
      2: "french",
      4: "italian",
      8: "german",
      16: "spanish",
      32: "croatian",
      64: "czech",
      128: "danish"
    },
    language_bits1: {
      1: "dutch",
      2: "finnish",
      4: "greek",
      8: "hungarian",
      16: "norwegian",
      32: "polish",
      64: "portuguese",
      128: "slovakian"
    },
    language_bits2: {
      1: "slovenian",
      2: "swedish",
      4: "russian",
      8: "turkish",
      16: "latvian",
      32: "ukrainian",
      64: "arabic",
      128: "farsi"
    },
    language_bits3: {
      1: "bulgarian",
      2: "romanian",
      4: "chinese",
      8: "japanese",
      16: "korean",
      32: "taiwanese",
      64: "thai",
      128: "hebrew"
    },
    language_bits4: {
      1: "brazilian_portuguese",
      2: "indonesian",
      4: "malaysian",
      8: "vietnamese",
      16: "burmese",
      32: "mongolian"
    },
    lap_trigger: {
      0: "manual",
      1: "time",
      2: "distance",
      3: "position_start",
      4: "position_lap",
      5: "position_waypoint",
      6: "position_marked",
      7: "session_end",
      8: "fitness_equipment"
    },
    lateral_raise_exercise_name: {
      0: "45_degree_cable_external_rotation",
      1: "alternating_lateral_raise_with_static_hold",
      2: "bar_muscle_up",
      3: "bent_over_lateral_raise",
      4: "cable_diagonal_raise",
      5: "cable_front_raise",
      6: "calorie_row",
      7: "combo_shoulder_raise",
      8: "dumbbell_diagonal_raise",
      9: "dumbbell_v_raise",
      10: "front_raise",
      11: "leaning_dumbbell_lateral_raise",
      12: "lying_dumbbell_raise",
      13: "muscle_up",
      14: "one_arm_cable_lateral_raise",
      15: "overhand_grip_rear_lateral_raise",
      16: "plate_raises",
      17: "ring_dip",
      18: "weighted_ring_dip",
      19: "ring_muscle_up",
      20: "weighted_ring_muscle_up",
      21: "rope_climb",
      22: "weighted_rope_climb",
      23: "scaption",
      24: "seated_lateral_raise",
      25: "seated_rear_lateral_raise",
      26: "side_lying_lateral_raise",
      27: "standing_lift",
      28: "suspended_row",
      29: "underhand_grip_rear_lateral_raise",
      30: "wall_slide",
      31: "weighted_wall_slide",
      32: "arm_circles",
      33: "shaving_the_head",
      34: "dumbbell_lateral_raise",
      36: "ring_dip_kipping",
      37: "wall_walk",
      38: "dumbbell_front_raise_wheelchair",
      39: "dumbbell_lateral_raise_wheelchair",
      40: "pole_double_arm_overhead_and_forward_wheelchair",
      41: "pole_straight_arm_overhead_wheelchair"
    },
    left_right_balance: {
      127: "mask",
      128: "right"
    },
    left_right_balance100: {
      16383: "mask",
      32768: "right"
    },
    leg_curl_exercise_name: {
      0: "leg_curl",
      1: "weighted_leg_curl",
      2: "good_morning",
      3: "seated_barbell_good_morning",
      4: "single_leg_barbell_good_morning",
      5: "single_leg_sliding_leg_curl",
      6: "sliding_leg_curl",
      7: "split_barbell_good_morning",
      8: "split_stance_extension",
      9: "staggered_stance_good_morning",
      10: "swiss_ball_hip_raise_and_leg_curl",
      11: "zercher_good_morning",
      12: "band_good_morning",
      13: "bar_good_morning"
    },
    leg_raise_exercise_name: {
      0: "hanging_knee_raise",
      1: "hanging_leg_raise",
      2: "weighted_hanging_leg_raise",
      3: "hanging_single_leg_raise",
      4: "weighted_hanging_single_leg_raise",
      5: "kettlebell_leg_raises",
      6: "leg_lowering_drill",
      7: "weighted_leg_lowering_drill",
      8: "lying_straight_leg_raise",
      9: "weighted_lying_straight_leg_raise",
      10: "medicine_ball_leg_drops",
      11: "quadruped_leg_raise",
      12: "weighted_quadruped_leg_raise",
      13: "reverse_leg_raise",
      14: "weighted_reverse_leg_raise",
      15: "reverse_leg_raise_on_swiss_ball",
      16: "weighted_reverse_leg_raise_on_swiss_ball",
      17: "single_leg_lowering_drill",
      18: "weighted_single_leg_lowering_drill",
      19: "weighted_hanging_knee_raise",
      20: "lateral_stepover",
      21: "weighted_lateral_stepover"
    },
    length_type: {
      0: "idle",
      1: "active"
    },
    local_date_time: {
      268435456: "min"
    },
    local_device_type: {
      0: "gps",
      1: "glonass",
      2: "gps_glonass",
      3: "accelerometer",
      4: "barometer",
      5: "temperature",
      10: "whr",
      12: "sensor_hub"
    },
    localtime_into_day: {},
    lunge_exercise_name: {
      0: "overhead_lunge",
      1: "lunge_matrix",
      2: "weighted_lunge_matrix",
      3: "alternating_barbell_forward_lunge",
      4: "alternating_dumbbell_lunge_with_reach",
      5: "back_foot_elevated_dumbbell_split_squat",
      6: "barbell_box_lunge",
      7: "barbell_bulgarian_split_squat",
      8: "barbell_crossover_lunge",
      9: "barbell_front_split_squat",
      10: "barbell_lunge",
      11: "barbell_reverse_lunge",
      12: "barbell_side_lunge",
      13: "barbell_split_squat",
      14: "core_control_rear_lunge",
      15: "diagonal_lunge",
      16: "drop_lunge",
      17: "dumbbell_box_lunge",
      18: "dumbbell_bulgarian_split_squat",
      19: "dumbbell_crossover_lunge",
      20: "dumbbell_diagonal_lunge",
      21: "dumbbell_lunge",
      22: "dumbbell_lunge_and_rotation",
      23: "dumbbell_overhead_bulgarian_split_squat",
      24: "dumbbell_reverse_lunge_to_high_knee_and_press",
      25: "dumbbell_side_lunge",
      26: "elevated_front_foot_barbell_split_squat",
      27: "front_foot_elevated_dumbbell_split_squat",
      28: "gunslinger_lunge",
      29: "lawnmower_lunge",
      30: "low_lunge_with_isometric_adduction",
      31: "low_side_to_side_lunge",
      32: "lunge",
      33: "weighted_lunge",
      34: "lunge_with_arm_reach",
      35: "lunge_with_diagonal_reach",
      36: "lunge_with_side_bend",
      37: "offset_dumbbell_lunge",
      38: "offset_dumbbell_reverse_lunge",
      39: "overhead_bulgarian_split_squat",
      40: "overhead_dumbbell_reverse_lunge",
      41: "overhead_dumbbell_split_squat",
      42: "overhead_lunge_with_rotation",
      43: "reverse_barbell_box_lunge",
      44: "reverse_box_lunge",
      45: "reverse_dumbbell_box_lunge",
      46: "reverse_dumbbell_crossover_lunge",
      47: "reverse_dumbbell_diagonal_lunge",
      48: "reverse_lunge_with_reach_back",
      49: "weighted_reverse_lunge_with_reach_back",
      50: "reverse_lunge_with_twist_and_overhead_reach",
      51: "weighted_reverse_lunge_with_twist_and_overhead_reach",
      52: "reverse_sliding_box_lunge",
      53: "weighted_reverse_sliding_box_lunge",
      54: "reverse_sliding_lunge",
      55: "weighted_reverse_sliding_lunge",
      56: "runners_lunge_to_balance",
      57: "weighted_runners_lunge_to_balance",
      58: "shifting_side_lunge",
      59: "side_and_crossover_lunge",
      60: "weighted_side_and_crossover_lunge",
      61: "side_lunge",
      62: "weighted_side_lunge",
      63: "side_lunge_and_press",
      64: "side_lunge_jump_off",
      65: "side_lunge_sweep",
      66: "weighted_side_lunge_sweep",
      67: "side_lunge_to_crossover_tap",
      68: "weighted_side_lunge_to_crossover_tap",
      69: "side_to_side_lunge_chops",
      70: "weighted_side_to_side_lunge_chops",
      71: "siff_jump_lunge",
      72: "weighted_siff_jump_lunge",
      73: "single_arm_reverse_lunge_and_press",
      74: "sliding_lateral_lunge",
      75: "weighted_sliding_lateral_lunge",
      76: "walking_barbell_lunge",
      77: "walking_dumbbell_lunge",
      78: "walking_lunge",
      79: "weighted_walking_lunge",
      80: "wide_grip_overhead_barbell_split_squat",
      81: "alternating_dumbbell_lunge",
      82: "dumbbell_reverse_lunge",
      83: "overhead_dumbbell_lunge",
      84: "scissor_power_switch",
      85: "dumbbell_overhead_walking_lunge",
      86: "curtsy_lunge",
      87: "weighted_curtsy_lunge",
      88: "weighted_shifting_side_lunge",
      89: "weighted_side_lunge_and_press",
      90: "weighted_side_lunge_jump_off"
    },
    manufacturer: FIT_PROFILE_MANUFACTURERS,
    max_met_category: {
      0: "generic",
      1: "cycling"
    },
    max_met_heart_rate_source: {
      0: "whr",
      1: "hrm"
    },
    max_met_speed_source: {
      0: "onboard_gps",
      1: "connected_gps",
      2: "cadence"
    },
    mesg_count: {
      0: "num_per_file",
      1: "max_per_file",
      2: "max_per_file_type"
    },
    mesg_num: {
      0: "file_id",
      1: "capabilities",
      2: "device_settings",
      3: "user_profile",
      4: "hrm_profile",
      5: "sdm_profile",
      6: "bike_profile",
      7: "zones_target",
      8: "hr_zone",
      9: "power_zone",
      10: "met_zone",
      12: "sport",
      13: "training_settings",
      15: "goal",
      18: "session",
      19: "lap",
      20: "record",
      21: "event",
      23: "device_info",
      26: "workout",
      27: "workout_step",
      28: "schedule",
      30: "weight_scale",
      31: "course",
      32: "course_point",
      33: "totals",
      34: "activity",
      35: "software",
      37: "file_capabilities",
      38: "mesg_capabilities",
      39: "field_capabilities",
      49: "file_creator",
      51: "blood_pressure",
      53: "speed_zone",
      55: "monitoring",
      72: "training_file",
      78: "hrv",
      79: "user_metrics",
      80: "ant_rx",
      81: "ant_tx",
      82: "ant_channel_id",
      101: "length",
      103: "monitoring_info",
      104: "battery",
      105: "pad",
      106: "slave_device",
      127: "connectivity",
      128: "weather_conditions",
      129: "weather_alert",
      131: "cadence_zone",
      132: "hr",
      140: "activity_metrics",
      142: "segment_lap",
      145: "memo_glob",
      148: "segment_id",
      149: "segment_leaderboard_entry",
      150: "segment_point",
      151: "segment_file",
      158: "workout_session",
      159: "watchface_settings",
      160: "gps_metadata",
      161: "camera_event",
      162: "timestamp_correlation",
      164: "gyroscope_data",
      165: "accelerometer_data",
      167: "three_d_sensor_calibration",
      169: "video_frame",
      174: "obdii_data",
      177: "nmea_sentence",
      178: "aviation_attitude",
      184: "video",
      185: "video_title",
      186: "video_description",
      187: "video_clip",
      188: "ohr_settings",
      200: "exd_screen_configuration",
      201: "exd_data_field_configuration",
      202: "exd_data_concept_configuration",
      206: "field_description",
      207: "developer_data_id",
      208: "magnetometer_data",
      209: "barometer_data",
      210: "one_d_sensor_calibration",
      211: "monitoring_hr_data",
      216: "time_in_zone",
      225: "set",
      227: "stress_level",
      229: "max_met_data",
      258: "dive_settings",
      259: "dive_gas",
      262: "dive_alarm",
      264: "exercise_title",
      268: "dive_summary",
      269: "spo2_data",
      275: "sleep_level",
      285: "jump",
      289: "aad_accel_features",
      290: "beat_intervals",
      297: "respiration_rate",
      302: "hsa_accelerometer_data",
      304: "hsa_step_data",
      305: "hsa_spo2_data",
      306: "hsa_stress_data",
      307: "hsa_respiration_data",
      308: "hsa_heart_rate_data",
      312: "split",
      313: "split_summary",
      314: "hsa_body_battery_data",
      315: "hsa_event",
      317: "climb_pro",
      319: "tank_update",
      323: "tank_summary",
      346: "sleep_assessment",
      370: "hrv_status_summary",
      371: "hrv_value",
      372: "raw_bbi",
      375: "device_aux_battery_info",
      376: "hsa_gyroscope_data",
      387: "chrono_shot_session",
      388: "chrono_shot_data",
      389: "hsa_configuration_data",
      393: "dive_apnea_alarm",
      398: "skin_temp_overnight",
      409: "hsa_wrist_temperature_data",
      412: "nap_event",
      470: "sleep_disruption_severity_period",
      471: "sleep_disruption_overnight_severity",
      65280: "mfg_range_min",
      65534: "mfg_range_max"
    },
    message_index: {
      4095: "mask",
      28672: "reserved",
      32768: "selected"
    },
    move_exercise_name: {
      0: "arch_and_curl",
      1: "arm_circles_with_ball_band_and_weight",
      2: "arm_stretch",
      3: "back_massage",
      4: "belly_breathing",
      5: "bridge_with_ball",
      6: "diamond_leg_crunch",
      7: "diamond_leg_lift",
      8: "eight_point_shoulder_opener",
      9: "foot_rolling",
      10: "footwork",
      11: "footwork_on_disc",
      12: "forward_fold",
      13: "frog_with_band",
      14: "half_roll_up",
      15: "hamstring_curl",
      16: "hamstring_stretch",
      17: "hip_stretch",
      18: "hug_a_tree_with_ball_band_and_weight",
      19: "knee_circles",
      20: "knee_folds_on_disc",
      21: "lateral_flexion",
      22: "leg_stretch_with_band",
      23: "leg_stretch_with_leg_circles",
      24: "lower_lift_on_disc",
      25: "lunge_squat",
      26: "lunges_with_knee_lift",
      27: "mermaid_stretch",
      28: "neutral_pelvic_position",
      29: "pelvic_clocks_on_disc",
      30: "pilates_plie_squats_parallel_turned_out_flat_and_heels_with_chair",
      31: "piriformis_stretch",
      32: "plank_knee_crosses",
      33: "plank_knee_pulls",
      34: "plank_up_downs",
      35: "prayer_mudra",
      36: "psoas_lunge_stretch",
      37: "ribcage_breathing",
      38: "roll_down",
      39: "roll_up_with_weight_and_band",
      40: "saw",
      41: "scapular_stabilization",
      42: "scissors_on_disc",
      43: "seated_hip_stretchup",
      44: "seated_twist",
      45: "shaving_the_head_with_ball_band_and_weight",
      46: "spinal_twist",
      47: "spinal_twist_stretch",
      48: "spine_stretch_forward",
      49: "squat_open_arm_twist_pose",
      50: "squats_with_ball",
      51: "stand_and_hang",
      52: "standing_side_stretch",
      53: "standing_single_leg_forward_bend_with_it_band_opener",
      54: "straight_leg_crunch_with_leg_lift",
      55: "straight_leg_crunch_with_leg_lift_with_ball",
      56: "straight_leg_crunch_with_legs_crossed",
      57: "straight_leg_crunch_with_legs_crossed_with_ball",
      58: "straight_leg_diagonal_crunch",
      59: "straight_leg_diagonal_crunch_with_ball",
      60: "tailbone_curl",
      61: "throat_lock",
      62: "tick_tock_side_roll",
      63: "twist",
      64: "v_leg_crunches",
      65: "v_sit",
      66: "forward_fold_wheelchair",
      67: "forward_fold_plus_wheelchair",
      68: "arm_circles_low_forward_wheelchair",
      69: "arm_circles_mid_forward_wheelchair",
      70: "arm_circles_high_forward_wheelchair",
      71: "arm_circles_low_backward_wheelchair",
      72: "arm_circles_mid_backward_wheelchair",
      73: "arm_circles_high_backward_wheelchair",
      74: "core_twists_wheelchair",
      75: "arm_raise_wheelchair",
      76: "chest_expand_wheelchair",
      77: "arm_extend_wheelchair",
      78: "forward_bend_wheelchair",
      79: "toe_touch_wheelchair",
      80: "extended_toe_touch_wheelchair",
      81: "seated_arm_circles",
      82: "trunk_rotations",
      83: "seated_trunk_rotations",
      84: "toe_touch"
    },
    nap_period_feedback: {
      0: "none",
      1: "multiple_naps_during_day",
      2: "jetlag_ideal_timing_ideal_duration",
      3: "jetlag_ideal_timing_long_duration",
      4: "jetlag_late_timing_ideal_duration",
      5: "jetlag_late_timing_long_duration",
      6: "ideal_timing_ideal_duration_low_need",
      7: "ideal_timing_ideal_duration_high_need",
      8: "ideal_timing_long_duration_low_need",
      9: "ideal_timing_long_duration_high_need",
      10: "late_timing_ideal_duration_low_need",
      11: "late_timing_ideal_duration_high_need",
      12: "late_timing_long_duration_low_need",
      13: "late_timing_long_duration_high_need",
      14: "ideal_duration_low_need",
      15: "ideal_duration_high_need",
      16: "long_duration_low_need",
      17: "long_duration_high_need"
    },
    nap_source: {
      0: "automatic",
      1: "manual_device",
      2: "manual_gc"
    },
    no_fly_time_mode: {
      0: "standard",
      1: "flat24_hours"
    },
    olympic_lift_exercise_name: {
      0: "barbell_hang_power_clean",
      1: "barbell_hang_squat_clean",
      2: "barbell_power_clean",
      3: "barbell_power_snatch",
      4: "barbell_squat_clean",
      5: "clean_and_jerk",
      6: "barbell_hang_power_snatch",
      7: "barbell_hang_pull",
      8: "barbell_high_pull",
      9: "barbell_snatch",
      10: "barbell_split_jerk",
      11: "clean",
      12: "dumbbell_clean",
      13: "dumbbell_hang_pull",
      14: "one_hand_dumbbell_split_snatch",
      15: "push_jerk",
      16: "single_arm_dumbbell_snatch",
      17: "single_arm_hang_snatch",
      18: "single_arm_kettlebell_snatch",
      19: "split_jerk",
      20: "squat_clean_and_jerk",
      21: "dumbbell_hang_snatch",
      22: "dumbbell_power_clean_and_jerk",
      23: "dumbbell_power_clean_and_push_press",
      24: "dumbbell_power_clean_and_strict_press",
      25: "dumbbell_snatch",
      26: "medicine_ball_clean",
      27: "clean_and_press",
      28: "snatch"
    },
    plank_exercise_name: {
      0: "45_degree_plank",
      1: "weighted45_degree_plank",
      2: "90_degree_static_hold",
      3: "weighted90_degree_static_hold",
      4: "bear_crawl",
      5: "weighted_bear_crawl",
      6: "cross_body_mountain_climber",
      7: "weighted_cross_body_mountain_climber",
      8: "elbow_plank_pike_jacks",
      9: "weighted_elbow_plank_pike_jacks",
      10: "elevated_feet_plank",
      11: "weighted_elevated_feet_plank",
      12: "elevator_abs",
      13: "weighted_elevator_abs",
      14: "extended_plank",
      15: "weighted_extended_plank",
      16: "full_plank_passe_twist",
      17: "weighted_full_plank_passe_twist",
      18: "inching_elbow_plank",
      19: "weighted_inching_elbow_plank",
      20: "inchworm_to_side_plank",
      21: "weighted_inchworm_to_side_plank",
      22: "kneeling_plank",
      23: "weighted_kneeling_plank",
      24: "kneeling_side_plank_with_leg_lift",
      25: "weighted_kneeling_side_plank_with_leg_lift",
      26: "lateral_roll",
      27: "weighted_lateral_roll",
      28: "lying_reverse_plank",
      29: "weighted_lying_reverse_plank",
      30: "medicine_ball_mountain_climber",
      31: "weighted_medicine_ball_mountain_climber",
      32: "modified_mountain_climber_and_extension",
      33: "weighted_modified_mountain_climber_and_extension",
      34: "mountain_climber",
      35: "weighted_mountain_climber",
      36: "mountain_climber_on_sliding_discs",
      37: "weighted_mountain_climber_on_sliding_discs",
      38: "mountain_climber_with_feet_on_bosu_ball",
      39: "weighted_mountain_climber_with_feet_on_bosu_ball",
      40: "mountain_climber_with_hands_on_bench",
      41: "mountain_climber_with_hands_on_swiss_ball",
      42: "weighted_mountain_climber_with_hands_on_swiss_ball",
      43: "plank",
      44: "plank_jacks_with_feet_on_sliding_discs",
      45: "weighted_plank_jacks_with_feet_on_sliding_discs",
      46: "plank_knee_twist",
      47: "weighted_plank_knee_twist",
      48: "plank_pike_jumps",
      49: "weighted_plank_pike_jumps",
      50: "plank_pikes",
      51: "weighted_plank_pikes",
      52: "plank_to_stand_up",
      53: "weighted_plank_to_stand_up",
      54: "plank_with_arm_raise",
      55: "weighted_plank_with_arm_raise",
      56: "plank_with_knee_to_elbow",
      57: "weighted_plank_with_knee_to_elbow",
      58: "plank_with_oblique_crunch",
      59: "weighted_plank_with_oblique_crunch",
      60: "plyometric_side_plank",
      61: "weighted_plyometric_side_plank",
      62: "rolling_side_plank",
      63: "weighted_rolling_side_plank",
      64: "side_kick_plank",
      65: "weighted_side_kick_plank",
      66: "side_plank",
      67: "weighted_side_plank",
      68: "side_plank_and_row",
      69: "weighted_side_plank_and_row",
      70: "side_plank_lift",
      71: "weighted_side_plank_lift",
      72: "side_plank_with_elbow_on_bosu_ball",
      73: "weighted_side_plank_with_elbow_on_bosu_ball",
      74: "side_plank_with_feet_on_bench",
      75: "weighted_side_plank_with_feet_on_bench",
      76: "side_plank_with_knee_circle",
      77: "weighted_side_plank_with_knee_circle",
      78: "side_plank_with_knee_tuck",
      79: "weighted_side_plank_with_knee_tuck",
      80: "side_plank_with_leg_lift",
      81: "weighted_side_plank_with_leg_lift",
      82: "side_plank_with_reach_under",
      83: "weighted_side_plank_with_reach_under",
      84: "single_leg_elevated_feet_plank",
      85: "weighted_single_leg_elevated_feet_plank",
      86: "single_leg_flex_and_extend",
      87: "weighted_single_leg_flex_and_extend",
      88: "single_leg_side_plank",
      89: "weighted_single_leg_side_plank",
      90: "spiderman_plank",
      91: "weighted_spiderman_plank",
      92: "straight_arm_plank",
      93: "weighted_straight_arm_plank",
      94: "straight_arm_plank_with_shoulder_touch",
      95: "weighted_straight_arm_plank_with_shoulder_touch",
      96: "swiss_ball_plank",
      97: "weighted_swiss_ball_plank",
      98: "swiss_ball_plank_leg_lift",
      99: "weighted_swiss_ball_plank_leg_lift",
      100: "swiss_ball_plank_leg_lift_and_hold",
      101: "swiss_ball_plank_with_feet_on_bench",
      102: "weighted_swiss_ball_plank_with_feet_on_bench",
      103: "swiss_ball_prone_jackknife",
      104: "weighted_swiss_ball_prone_jackknife",
      105: "swiss_ball_side_plank",
      106: "weighted_swiss_ball_side_plank",
      107: "three_way_plank",
      108: "weighted_three_way_plank",
      109: "towel_plank_and_knee_in",
      110: "weighted_towel_plank_and_knee_in",
      111: "t_stabilization",
      112: "weighted_t_stabilization",
      113: "turkish_get_up_to_side_plank",
      114: "weighted_turkish_get_up_to_side_plank",
      115: "two_point_plank",
      116: "weighted_two_point_plank",
      117: "weighted_plank",
      118: "wide_stance_plank_with_diagonal_arm_lift",
      119: "weighted_wide_stance_plank_with_diagonal_arm_lift",
      120: "wide_stance_plank_with_diagonal_leg_lift",
      121: "weighted_wide_stance_plank_with_diagonal_leg_lift",
      122: "wide_stance_plank_with_leg_lift",
      123: "weighted_wide_stance_plank_with_leg_lift",
      124: "wide_stance_plank_with_opposite_arm_and_leg_lift",
      125: "weighted_mountain_climber_with_hands_on_bench",
      126: "weighted_swiss_ball_plank_leg_lift_and_hold",
      127: "weighted_wide_stance_plank_with_opposite_arm_and_leg_lift",
      128: "plank_with_feet_on_swiss_ball",
      129: "side_plank_to_plank_with_reach_under",
      130: "bridge_with_glute_lower_lift",
      131: "bridge_one_leg_bridge",
      132: "plank_with_arm_variations",
      133: "plank_with_leg_lift",
      134: "reverse_plank_with_leg_pull",
      135: "ring_plank_sprawls"
    },
    plyo_exercise_name: {
      0: "alternating_jump_lunge",
      1: "weighted_alternating_jump_lunge",
      2: "barbell_jump_squat",
      3: "body_weight_jump_squat",
      4: "weighted_jump_squat",
      5: "cross_knee_strike",
      6: "weighted_cross_knee_strike",
      7: "depth_jump",
      8: "weighted_depth_jump",
      9: "dumbbell_jump_squat",
      10: "dumbbell_split_jump",
      11: "front_knee_strike",
      12: "weighted_front_knee_strike",
      13: "high_box_jump",
      14: "weighted_high_box_jump",
      15: "isometric_explosive_body_weight_jump_squat",
      16: "weighted_isometric_explosive_jump_squat",
      17: "lateral_leap_and_hop",
      18: "weighted_lateral_leap_and_hop",
      19: "lateral_plyo_squats",
      20: "weighted_lateral_plyo_squats",
      21: "lateral_slide",
      22: "weighted_lateral_slide",
      23: "medicine_ball_overhead_throws",
      24: "medicine_ball_side_throw",
      25: "medicine_ball_slam",
      26: "side_to_side_medicine_ball_throws",
      27: "side_to_side_shuffle_jump",
      28: "weighted_side_to_side_shuffle_jump",
      29: "squat_jump_onto_box",
      30: "weighted_squat_jump_onto_box",
      31: "squat_jumps_in_and_out",
      32: "weighted_squat_jumps_in_and_out",
      33: "box_jump",
      34: "box_jump_overs",
      35: "box_jump_overs_over_the_box",
      36: "star_jump_squats",
      37: "jump_squat"
    },
    pose_exercise_name: {
      0: "all_fours",
      1: "ankle_to_knee",
      2: "baby_cobra",
      3: "boat",
      4: "bound_angle",
      5: "bound_seated_single_leg_forward_bend",
      6: "bow",
      7: "bowed_half_moon",
      8: "bridge",
      9: "cat",
      10: "chair",
      11: "childs",
      12: "corpse",
      13: "cow_face",
      14: "cow",
      15: "devotional_warrior",
      16: "dolphin_plank",
      17: "dolphin",
      18: "down_dog_knee_to_nose",
      19: "down_dog_split",
      20: "down_dog_split_open_hip_bent_knee",
      21: "downward_facing_dog",
      22: "eagle",
      23: "easy_seated",
      24: "extended_puppy",
      25: "extended_side_angle",
      26: "fish",
      27: "four_limbed_staff",
      28: "full_split",
      29: "gate",
      30: "half_chair_half_ankle_to_knee",
      31: "half_moon",
      32: "head_to_knee",
      33: "heron",
      34: "heros",
      35: "high_lunge",
      36: "knees_chest_chin",
      37: "lizard",
      38: "locust",
      39: "low_lunge",
      40: "low_lunge_twist",
      41: "low_lunge_with_knee_down",
      42: "mermaid",
      43: "mountain",
      44: "one_legged_downward_facing_pose_open_hip_bent_knee",
      45: "one_legged_pigeon",
      46: "peaceful_warrior",
      47: "plank",
      48: "plow",
      49: "reclined_hand_to_foot",
      50: "revolved_half_moon",
      51: "revolved_head_to_knee",
      52: "revolved_triangle",
      53: "runners_lunge",
      54: "seated_easy_side_bend",
      55: "seated_easy_twist",
      56: "seated_long_leg_forward_bend",
      57: "seated_wide_leg_forward_bend",
      58: "shoulder_stand",
      59: "side_boat",
      60: "side_plank",
      61: "sphinx",
      62: "squat_open_arm_twist",
      63: "squat_palm_press",
      64: "staff",
      65: "standing_arms_up",
      66: "standing_forward_bend_halfway_up",
      67: "standing_forward_bend",
      68: "standing_side_opener",
      69: "standing_single_leg_forward_bend",
      70: "standing_split",
      71: "standing_wide_leg_forward_bend",
      72: "standing_wide_leg_forward_bend_with_twist",
      73: "supine_spinal_twist",
      74: "table_top",
      75: "thread_the_needle",
      76: "thunderbolt",
      77: "thunderbolt_pose_both_sides_arm_stretch",
      78: "tree",
      79: "triangle",
      80: "up_dog",
      81: "upward_facing_plank",
      82: "warrior_one",
      83: "warrior_three",
      84: "warrior_two",
      85: "wheel",
      86: "wide_side_lunge",
      87: "deep_breathing_wheelchair",
      88: "deep_breathing_low_wheelchair",
      89: "deep_breathing_mid_wheelchair",
      90: "deep_breathing_high_wheelchair",
      91: "prayer_wheelchair",
      92: "overhead_prayer_wheelchair",
      93: "cactus_wheelchair",
      94: "breathing_punches_wheelchair",
      95: "breathing_punches_extended_wheelchair",
      96: "breathing_punches_overhead_wheelchair",
      97: "breathing_punches_overhead_and_down_wheelchair",
      98: "breathing_punches_side_wheelchair",
      99: "breathing_punches_extended_side_wheelchair",
      100: "breathing_punches_overhead_side_wheelchair",
      101: "breathing_punches_overhead_and_down_side_wheelchair",
      102: "left_hand_back_wheelchair",
      103: "triangle_wheelchair",
      104: "thread_the_needle_wheelchair",
      105: "neck_flexion_and_extension_wheelchair",
      106: "neck_lateral_flexion_wheelchair",
      107: "spine_flexion_and_extension_wheelchair",
      108: "spine_rotation_wheelchair",
      109: "spine_lateral_flexion_wheelchair",
      110: "alternative_skiing_wheelchair",
      111: "reach_forward_wheelchair",
      112: "warrior_wheelchair",
      113: "reverse_warrior_wheelchair",
      114: "downward_facing_dog_to_cobra",
      115: "seated_cat_cow"
    },
    power_phase_type: {
      0: "power_phase_start_angle",
      1: "power_phase_end_angle",
      2: "power_phase_arc_length",
      3: "power_phase_center"
    },
    projectile_type: {
      0: "arrow",
      1: "rifle_cartridge",
      2: "pistol_cartridge",
      3: "shotshell",
      4: "air_rifle_pellet",
      5: "other"
    },
    pull_up_exercise_name: {
      0: "banded_pull_ups",
      1: "30_degree_lat_pulldown",
      2: "band_assisted_chin_up",
      3: "close_grip_chin_up",
      4: "weighted_close_grip_chin_up",
      5: "close_grip_lat_pulldown",
      6: "crossover_chin_up",
      7: "weighted_crossover_chin_up",
      8: "ez_bar_pullover",
      9: "hanging_hurdle",
      10: "weighted_hanging_hurdle",
      11: "kneeling_lat_pulldown",
      12: "kneeling_underhand_grip_lat_pulldown",
      13: "lat_pulldown",
      14: "mixed_grip_chin_up",
      15: "weighted_mixed_grip_chin_up",
      16: "mixed_grip_pull_up",
      17: "weighted_mixed_grip_pull_up",
      18: "reverse_grip_pulldown",
      19: "standing_cable_pullover",
      20: "straight_arm_pulldown",
      21: "swiss_ball_ez_bar_pullover",
      22: "towel_pull_up",
      23: "weighted_towel_pull_up",
      24: "weighted_pull_up",
      25: "wide_grip_lat_pulldown",
      26: "wide_grip_pull_up",
      27: "weighted_wide_grip_pull_up",
      28: "burpee_pull_up",
      29: "weighted_burpee_pull_up",
      30: "jumping_pull_ups",
      31: "weighted_jumping_pull_ups",
      32: "kipping_pull_up",
      33: "weighted_kipping_pull_up",
      34: "l_pull_up",
      35: "weighted_l_pull_up",
      36: "suspended_chin_up",
      37: "weighted_suspended_chin_up",
      38: "pull_up",
      39: "chin_up",
      40: "neutral_grip_chin_up",
      41: "weighted_chin_up",
      42: "band_assisted_pull_up",
      43: "neutral_grip_pull_up",
      44: "weighted_neutral_grip_chin_up",
      45: "weighted_neutral_grip_pull_up"
    },
    push_up_exercise_name: {
      0: "chest_press_with_band",
      1: "alternating_staggered_push_up",
      2: "weighted_alternating_staggered_push_up",
      3: "alternating_hands_medicine_ball_push_up",
      4: "weighted_alternating_hands_medicine_ball_push_up",
      5: "bosu_ball_push_up",
      6: "weighted_bosu_ball_push_up",
      7: "clapping_push_up",
      8: "weighted_clapping_push_up",
      9: "close_grip_medicine_ball_push_up",
      10: "weighted_close_grip_medicine_ball_push_up",
      11: "close_hands_push_up",
      12: "weighted_close_hands_push_up",
      13: "decline_push_up",
      14: "weighted_decline_push_up",
      15: "diamond_push_up",
      16: "weighted_diamond_push_up",
      17: "explosive_crossover_push_up",
      18: "weighted_explosive_crossover_push_up",
      19: "explosive_push_up",
      20: "weighted_explosive_push_up",
      21: "feet_elevated_side_to_side_push_up",
      22: "weighted_feet_elevated_side_to_side_push_up",
      23: "hand_release_push_up",
      24: "weighted_hand_release_push_up",
      25: "handstand_push_up",
      26: "weighted_handstand_push_up",
      27: "incline_push_up",
      28: "weighted_incline_push_up",
      29: "isometric_explosive_push_up",
      30: "weighted_isometric_explosive_push_up",
      31: "judo_push_up",
      32: "weighted_judo_push_up",
      33: "kneeling_push_up",
      34: "weighted_kneeling_push_up",
      35: "medicine_ball_chest_pass",
      36: "medicine_ball_push_up",
      37: "weighted_medicine_ball_push_up",
      38: "one_arm_push_up",
      39: "weighted_one_arm_push_up",
      40: "weighted_push_up",
      41: "push_up_and_row",
      42: "weighted_push_up_and_row",
      43: "push_up_plus",
      44: "weighted_push_up_plus",
      45: "push_up_with_feet_on_swiss_ball",
      46: "weighted_push_up_with_feet_on_swiss_ball",
      47: "push_up_with_one_hand_on_medicine_ball",
      48: "weighted_push_up_with_one_hand_on_medicine_ball",
      49: "shoulder_push_up",
      50: "weighted_shoulder_push_up",
      51: "single_arm_medicine_ball_push_up",
      52: "weighted_single_arm_medicine_ball_push_up",
      53: "spiderman_push_up",
      54: "weighted_spiderman_push_up",
      55: "stacked_feet_push_up",
      56: "weighted_stacked_feet_push_up",
      57: "staggered_hands_push_up",
      58: "weighted_staggered_hands_push_up",
      59: "suspended_push_up",
      60: "weighted_suspended_push_up",
      61: "swiss_ball_push_up",
      62: "weighted_swiss_ball_push_up",
      63: "swiss_ball_push_up_plus",
      64: "weighted_swiss_ball_push_up_plus",
      65: "t_push_up",
      66: "weighted_t_push_up",
      67: "triple_stop_push_up",
      68: "weighted_triple_stop_push_up",
      69: "wide_hands_push_up",
      70: "weighted_wide_hands_push_up",
      71: "parallette_handstand_push_up",
      72: "weighted_parallette_handstand_push_up",
      73: "ring_handstand_push_up",
      74: "weighted_ring_handstand_push_up",
      75: "ring_push_up",
      76: "weighted_ring_push_up",
      77: "push_up",
      78: "pilates_pushup",
      79: "dynamic_push_up",
      80: "kipping_handstand_push_up",
      81: "shoulder_tapping_push_up",
      82: "biceps_push_up",
      83: "hindu_push_up",
      84: "pike_push_up",
      85: "wide_grip_push_up",
      86: "weighted_biceps_push_up",
      87: "weighted_hindu_push_up",
      88: "weighted_pike_push_up",
      89: "kipping_parallette_handstand_push_up",
      90: "wall_push_up"
    },
    pwr_zone_calc: {
      0: "custom",
      1: "percent_ftp"
    },
    radar_threat_level_type: {
      0: "threat_unknown",
      1: "threat_none",
      2: "threat_approaching",
      3: "threat_approaching_fast"
    },
    rider_position_type: {
      0: "seated",
      1: "standing",
      2: "transition_to_seated",
      3: "transition_to_standing"
    },
    row_exercise_name: {
      0: "barbell_straight_leg_deadlift_to_row",
      1: "cable_row_standing",
      2: "dumbbell_row",
      3: "elevated_feet_inverted_row",
      4: "weighted_elevated_feet_inverted_row",
      5: "face_pull",
      6: "face_pull_with_external_rotation",
      7: "inverted_row_with_feet_on_swiss_ball",
      8: "weighted_inverted_row_with_feet_on_swiss_ball",
      9: "kettlebell_row",
      10: "modified_inverted_row",
      11: "weighted_modified_inverted_row",
      12: "neutral_grip_alternating_dumbbell_row",
      13: "one_arm_bent_over_row",
      14: "one_legged_dumbbell_row",
      15: "renegade_row",
      16: "reverse_grip_barbell_row",
      17: "rope_handle_cable_row",
      18: "seated_cable_row",
      19: "seated_dumbbell_row",
      20: "single_arm_cable_row",
      21: "single_arm_cable_row_and_rotation",
      22: "single_arm_inverted_row",
      23: "weighted_single_arm_inverted_row",
      24: "single_arm_neutral_grip_dumbbell_row",
      25: "single_arm_neutral_grip_dumbbell_row_and_rotation",
      26: "suspended_inverted_row",
      27: "weighted_suspended_inverted_row",
      28: "t_bar_row",
      29: "towel_grip_inverted_row",
      30: "weighted_towel_grip_inverted_row",
      31: "underhand_grip_cable_row",
      32: "v_grip_cable_row",
      33: "wide_grip_seated_cable_row",
      34: "alternating_dumbbell_row",
      35: "inverted_row",
      36: "row",
      37: "weighted_row",
      38: "indoor_row",
      39: "banded_face_pulls",
      40: "chest_supported_dumbbell_row",
      41: "decline_ring_row",
      42: "elevated_ring_row",
      43: "rdl_bent_over_row_with_barbell_dumbbell",
      44: "ring_row",
      45: "barbell_row",
      46: "bent_over_row_with_barbell",
      47: "bent_over_row_with_dumbell",
      48: "seated_underhand_grip_cable_row",
      49: "trx_inverted_row",
      50: "weighted_inverted_row",
      51: "weighted_trx_inverted_row",
      52: "dumbbell_row_wheelchair"
    },
    run_exercise_name: {
      0: "run",
      1: "walk",
      2: "jog",
      3: "sprint",
      4: "run_or_walk",
      5: "speed_walk",
      6: "warm_up"
    },
    run_indoor_exercise_name: {
      0: "indoor_track_run",
      1: "treadmill"
    },
    sandbag_exercise_name: {
      0: "around_the_world",
      1: "back_squat",
      2: "bear_crawl_pull_through",
      3: "bear_hug_squat",
      4: "clean",
      5: "clean_and_press",
      6: "curl",
      7: "front_carry",
      8: "front_squat",
      9: "lunge",
      10: "overhead_press",
      11: "plank_pull_through",
      12: "rotational_lunge",
      13: "row",
      14: "russian_twist",
      15: "shouldering",
      16: "shoveling",
      17: "side_lunge",
      18: "sprint",
      19: "zercher_squat"
    },
    schedule: {
      0: "workout",
      1: "course"
    },
    segment_delete_status: {
      0: "do_not_delete",
      1: "delete_one",
      2: "delete_all"
    },
    segment_lap_status: {
      0: "end",
      1: "fail"
    },
    segment_leaderboard_type: {
      0: "overall",
      1: "personal_best",
      2: "connections",
      3: "group",
      4: "challenger",
      5: "kom",
      6: "qom",
      7: "pr",
      8: "goal",
      9: "carrot",
      10: "club_leader",
      11: "rival",
      12: "last",
      13: "recent_best",
      14: "course_record"
    },
    segment_selection_type: {
      0: "starred",
      1: "suggested"
    },
    sensor_type: {
      0: "accelerometer",
      1: "gyroscope",
      2: "compass",
      3: "barometer"
    },
    session_trigger: {
      0: "activity_end",
      1: "manual",
      2: "auto_multi_sport",
      3: "fitness_equipment"
    },
    set_type: {
      0: "rest",
      1: "active"
    },
    shoulder_press_exercise_name: {
      0: "alternating_dumbbell_shoulder_press",
      1: "arnold_press",
      2: "barbell_front_squat_to_push_press",
      3: "barbell_push_press",
      4: "barbell_shoulder_press",
      5: "dead_curl_press",
      6: "dumbbell_alternating_shoulder_press_and_twist",
      7: "dumbbell_hammer_curl_to_lunge_to_press",
      8: "dumbbell_push_press",
      9: "floor_inverted_shoulder_press",
      10: "weighted_floor_inverted_shoulder_press",
      11: "inverted_shoulder_press",
      12: "weighted_inverted_shoulder_press",
      13: "one_arm_push_press",
      14: "overhead_barbell_press",
      15: "overhead_dumbbell_press",
      16: "seated_barbell_shoulder_press",
      17: "seated_dumbbell_shoulder_press",
      18: "single_arm_dumbbell_shoulder_press",
      19: "single_arm_step_up_and_press",
      20: "smith_machine_overhead_press",
      21: "split_stance_hammer_curl_to_press",
      22: "swiss_ball_dumbbell_shoulder_press",
      23: "weight_plate_front_raise",
      24: "dumbbell_shoulder_press",
      25: "military_press",
      27: "strict_press",
      28: "dumbbell_front_raise",
      29: "dumbbell_curl_to_overhead_press_wheelchair",
      30: "arnold_press_wheelchair",
      31: "overhead_dumbbell_press_wheelchair"
    },
    shoulder_stability_exercise_name: {
      0: "90_degree_cable_external_rotation",
      1: "band_external_rotation",
      2: "band_internal_rotation",
      3: "bent_arm_lateral_raise_and_external_rotation",
      4: "cable_external_rotation",
      5: "dumbbell_face_pull_with_external_rotation",
      6: "floor_i_raise",
      7: "weighted_floor_i_raise",
      8: "floor_t_raise",
      9: "weighted_floor_t_raise",
      10: "floor_y_raise",
      11: "weighted_floor_y_raise",
      12: "incline_i_raise",
      13: "weighted_incline_i_raise",
      14: "incline_l_raise",
      15: "weighted_incline_l_raise",
      16: "incline_t_raise",
      17: "weighted_incline_t_raise",
      18: "incline_w_raise",
      19: "weighted_incline_w_raise",
      20: "incline_y_raise",
      21: "weighted_incline_y_raise",
      22: "lying_external_rotation",
      23: "seated_dumbbell_external_rotation",
      24: "standing_l_raise",
      25: "swiss_ball_i_raise",
      26: "weighted_swiss_ball_i_raise",
      27: "swiss_ball_t_raise",
      28: "weighted_swiss_ball_t_raise",
      29: "swiss_ball_w_raise",
      30: "weighted_swiss_ball_w_raise",
      31: "swiss_ball_y_raise",
      32: "weighted_swiss_ball_y_raise",
      33: "cable_internal_rotation",
      34: "lying_internal_rotation",
      35: "seated_dumbbell_internal_rotation"
    },
    shrug_exercise_name: {
      0: "barbell_jump_shrug",
      1: "barbell_shrug",
      2: "barbell_upright_row",
      3: "behind_the_back_smith_machine_shrug",
      4: "dumbbell_jump_shrug",
      5: "dumbbell_shrug",
      6: "dumbbell_upright_row",
      7: "incline_dumbbell_shrug",
      8: "overhead_barbell_shrug",
      9: "overhead_dumbbell_shrug",
      10: "scaption_and_shrug",
      11: "scapular_retraction",
      12: "serratus_chair_shrug",
      13: "weighted_serratus_chair_shrug",
      14: "serratus_shrug",
      15: "weighted_serratus_shrug",
      16: "wide_grip_jump_shrug",
      17: "wide_grip_barbell_shrug",
      18: "behind_the_back_shrug",
      19: "dumbbell_shrug_wheelchair",
      20: "shrug_wheelchair",
      21: "shrug_arm_down_wheelchair",
      22: "shrug_arm_mid_wheelchair",
      23: "shrug_arm_up_wheelchair",
      24: "upright_row"
    },
    side: {
      0: "right",
      1: "left"
    },
    sit_up_exercise_name: {
      0: "alternating_sit_up",
      1: "weighted_alternating_sit_up",
      2: "bent_knee_v_up",
      3: "weighted_bent_knee_v_up",
      4: "butterfly_sit_up",
      5: "weighted_butterfly_situp",
      6: "cross_punch_roll_up",
      7: "weighted_cross_punch_roll_up",
      8: "crossed_arms_sit_up",
      9: "weighted_crossed_arms_sit_up",
      10: "get_up_sit_up",
      11: "weighted_get_up_sit_up",
      12: "hovering_sit_up",
      13: "weighted_hovering_sit_up",
      14: "kettlebell_sit_up",
      15: "medicine_ball_alternating_v_up",
      16: "medicine_ball_sit_up",
      17: "medicine_ball_v_up",
      18: "modified_sit_up",
      19: "negative_sit_up",
      20: "one_arm_full_sit_up",
      21: "reclining_circle",
      22: "weighted_reclining_circle",
      23: "reverse_curl_up",
      24: "weighted_reverse_curl_up",
      25: "single_leg_swiss_ball_jackknife",
      26: "weighted_single_leg_swiss_ball_jackknife",
      27: "the_teaser",
      28: "the_teaser_weighted",
      29: "three_part_roll_down",
      30: "weighted_three_part_roll_down",
      31: "v_up",
      32: "weighted_v_up",
      33: "weighted_russian_twist_on_swiss_ball",
      34: "weighted_sit_up",
      35: "x_abs",
      36: "weighted_x_abs",
      37: "sit_up",
      38: "ghd_sit_ups",
      39: "sit_up_turkish_get_up",
      40: "russian_twist_on_swiss_ball"
    },
    sled_exercise_name: {
      0: "backward_drag",
      1: "chest_press",
      2: "forward_drag",
      3: "low_push",
      4: "push",
      5: "row"
    },
    sledge_hammer_exercise_name: {
      0: "lateral_swing",
      1: "hammer_slam"
    },
    sleep_disruption_severity: {
      0: "none",
      1: "low",
      2: "medium",
      3: "high"
    },
    sleep_level: {
      0: "unmeasurable",
      1: "awake",
      2: "light",
      3: "deep",
      4: "rem"
    },
    source_type: {
      0: "ant",
      1: "antplus",
      2: "bluetooth",
      3: "bluetooth_low_energy",
      4: "wifi",
      5: "local"
    },
    split_type: {
      1: "ascent_split",
      2: "descent_split",
      3: "interval_active",
      4: "interval_rest",
      5: "interval_warmup",
      6: "interval_cooldown",
      7: "interval_recovery",
      8: "interval_other",
      9: "climb_active",
      10: "climb_rest",
      11: "surf_active",
      12: "run_active",
      13: "run_rest",
      14: "workout_round",
      17: "rwd_run",
      18: "rwd_walk",
      21: "windsurf_active",
      22: "rwd_stand",
      23: "transition",
      28: "ski_lift_split",
      29: "ski_run_split"
    },
    spo2_measurement_type: {
      0: "off_wrist",
      1: "spot_check",
      2: "continuous_check",
      3: "periodic"
    },
    sport: FIT_PROFILE_SPORTS,
    sport_bits0: {
      1: "generic",
      2: "running",
      4: "cycling",
      8: "transition",
      16: "fitness_equipment",
      32: "swimming",
      64: "basketball",
      128: "soccer"
    },
    sport_bits1: {
      1: "tennis",
      2: "american_football",
      4: "training",
      8: "walking",
      16: "cross_country_skiing",
      32: "alpine_skiing",
      64: "snowboarding",
      128: "rowing"
    },
    sport_bits2: {
      1: "mountaineering",
      2: "hiking",
      4: "multisport",
      8: "paddling",
      16: "flying",
      32: "e_biking",
      64: "motorcycling",
      128: "boating"
    },
    sport_bits3: {
      1: "driving",
      2: "golf",
      4: "hang_gliding",
      8: "horseback_riding",
      16: "hunting",
      32: "fishing",
      64: "inline_skating",
      128: "rock_climbing"
    },
    sport_bits4: {
      1: "sailing",
      2: "ice_skating",
      4: "sky_diving",
      8: "snowshoeing",
      16: "snowmobiling",
      32: "stand_up_paddleboarding",
      64: "surfing",
      128: "wakeboarding"
    },
    sport_bits5: {
      1: "water_skiing",
      2: "kayaking",
      4: "rafting",
      8: "windsurfing",
      16: "kitesurfing",
      32: "tactical",
      64: "jumpmaster",
      128: "boxing"
    },
    sport_bits6: {
      1: "floor_climbing"
    },
    sport_event: {
      0: "uncategorized",
      1: "geocaching",
      2: "fitness",
      3: "recreation",
      4: "race",
      5: "special_event",
      6: "training",
      7: "transportation",
      8: "touring"
    },
    squat_exercise_name: {
      0: "leg_press",
      1: "back_squat_with_body_bar",
      2: "back_squats",
      3: "weighted_back_squats",
      4: "balancing_squat",
      5: "weighted_balancing_squat",
      6: "barbell_back_squat",
      7: "barbell_box_squat",
      8: "barbell_front_squat",
      9: "barbell_hack_squat",
      10: "barbell_hang_squat_snatch",
      11: "barbell_lateral_step_up",
      12: "barbell_quarter_squat",
      13: "barbell_siff_squat",
      14: "barbell_squat_snatch",
      15: "barbell_squat_with_heels_raised",
      16: "barbell_stepover",
      17: "barbell_step_up",
      18: "bench_squat_with_rotational_chop",
      19: "weighted_bench_squat_with_rotational_chop",
      20: "body_weight_wall_squat",
      21: "weighted_wall_squat",
      22: "box_step_squat",
      23: "weighted_box_step_squat",
      24: "braced_squat",
      25: "crossed_arm_barbell_front_squat",
      26: "crossover_dumbbell_step_up",
      27: "dumbbell_front_squat",
      28: "dumbbell_split_squat",
      29: "dumbbell_squat",
      30: "dumbbell_squat_clean",
      31: "dumbbell_stepover",
      32: "dumbbell_step_up",
      33: "elevated_single_leg_squat",
      34: "weighted_elevated_single_leg_squat",
      35: "figure_four_squats",
      36: "weighted_figure_four_squats",
      37: "goblet_squat",
      38: "kettlebell_squat",
      39: "kettlebell_swing_overhead",
      40: "kettlebell_swing_with_flip_to_squat",
      41: "lateral_dumbbell_step_up",
      42: "one_legged_squat",
      43: "overhead_dumbbell_squat",
      44: "overhead_squat",
      45: "partial_single_leg_squat",
      46: "weighted_partial_single_leg_squat",
      47: "pistol_squat",
      48: "weighted_pistol_squat",
      49: "plie_slides",
      50: "weighted_plie_slides",
      51: "plie_squat",
      52: "weighted_plie_squat",
      53: "prisoner_squat",
      54: "weighted_prisoner_squat",
      55: "single_leg_bench_get_up",
      56: "weighted_single_leg_bench_get_up",
      57: "single_leg_bench_squat",
      58: "weighted_single_leg_bench_squat",
      59: "single_leg_squat_on_swiss_ball",
      60: "weighted_single_leg_squat_on_swiss_ball",
      61: "squat",
      62: "weighted_squat",
      63: "squats_with_band",
      64: "staggered_squat",
      65: "weighted_staggered_squat",
      66: "step_up",
      67: "weighted_step_up",
      68: "suitcase_squats",
      69: "sumo_squat",
      70: "sumo_squat_slide_in",
      71: "weighted_sumo_squat_slide_in",
      72: "sumo_squat_to_high_pull",
      73: "sumo_squat_to_stand",
      74: "weighted_sumo_squat_to_stand",
      75: "sumo_squat_with_rotation",
      76: "weighted_sumo_squat_with_rotation",
      77: "swiss_ball_body_weight_wall_squat",
      78: "weighted_swiss_ball_wall_squat",
      79: "thrusters",
      80: "uneven_squat",
      81: "weighted_uneven_squat",
      82: "waist_slimming_squat",
      83: "wall_ball",
      84: "wide_stance_barbell_squat",
      85: "wide_stance_goblet_squat",
      86: "zercher_squat",
      87: "kbs_overhead",
      88: "squat_and_side_kick",
      89: "squat_jumps_in_n_out",
      90: "pilates_plie_squats_parallel_turned_out_flat_and_heels",
      91: "releve_straight_leg_and_knee_bent_with_one_leg_variation",
      92: "alternating_box_dumbbell_step_ups",
      93: "dumbbell_overhead_squat_single_arm",
      94: "dumbbell_squat_snatch",
      95: "medicine_ball_squat",
      97: "wall_ball_squat_and_press",
      98: "squat_american_swing",
      100: "air_squat",
      101: "dumbbell_thrusters",
      102: "overhead_barbell_squat"
    },
    stair_stepper_exercise_name: {
      0: "stair_stepper"
    },
    stroke_type: {
      0: "no_event",
      1: "other",
      2: "serve",
      3: "forehand",
      4: "backhand",
      5: "smash"
    },
    sub_sport: FIT_PROFILE_SUB_SPORTS,
    supported_exd_screen_layouts: {
      1: "full_screen",
      2: "half_vertical",
      4: "half_horizontal",
      8: "half_vertical_right_split",
      16: "half_horizontal_bottom_split",
      32: "full_quarter_split",
      64: "half_vertical_left_split",
      128: "half_horizontal_top_split"
    },
    suspension_exercise_name: {
      0: "chest_fly",
      1: "chest_press",
      2: "crunch",
      3: "curl",
      4: "dip",
      5: "face_pull",
      6: "glute_bridge",
      7: "hamstring_curl",
      8: "hip_drop",
      9: "inverted_row",
      10: "knee_drive_jump",
      11: "knee_to_chest",
      12: "lat_pullover",
      13: "lunge",
      14: "mountain_climber",
      15: "pendulum",
      16: "pike",
      17: "plank",
      18: "power_pull",
      19: "pull_up",
      20: "push_up",
      21: "reverse_mountain_climber",
      22: "reverse_plank",
      23: "rollout",
      24: "row",
      25: "side_lunge",
      26: "side_plank",
      27: "single_leg_deadlift",
      28: "single_leg_squat",
      29: "sit_up",
      30: "split",
      31: "squat",
      32: "squat_jump",
      33: "tricep_press",
      34: "y_fly"
    },
    swim_stroke: {
      0: "freestyle",
      1: "backstroke",
      2: "breaststroke",
      3: "butterfly",
      4: "drill",
      5: "mixed",
      6: "im",
      7: "im_by_round",
      8: "rimo"
    },
    switch: {
      0: "off",
      1: "on",
      2: "auto"
    },
    tap_sensitivity: {
      0: "high",
      1: "medium",
      2: "low"
    },
    time_into_day: {},
    time_mode: {
      0: "hour12",
      1: "hour24",
      2: "military",
      3: "hour12_with_seconds",
      4: "hour24_with_seconds",
      5: "utc"
    },
    timer_trigger: {
      0: "manual",
      1: "auto",
      2: "fitness_equipment"
    },
    time_zone: {
      0: "almaty",
      1: "bangkok",
      2: "bombay",
      3: "brasilia",
      4: "cairo",
      5: "cape_verde_is",
      6: "darwin",
      7: "eniwetok",
      8: "fiji",
      9: "hong_kong",
      10: "islamabad",
      11: "kabul",
      12: "magadan",
      13: "mid_atlantic",
      14: "moscow",
      15: "muscat",
      16: "newfoundland",
      17: "samoa",
      18: "sydney",
      19: "tehran",
      20: "tokyo",
      21: "us_alaska",
      22: "us_atlantic",
      23: "us_central",
      24: "us_eastern",
      25: "us_hawaii",
      26: "us_mountain",
      27: "us_pacific",
      28: "other",
      29: "auckland",
      30: "kathmandu",
      31: "europe_western_wet",
      32: "europe_central_cet",
      33: "europe_eastern_eet",
      34: "jakarta",
      35: "perth",
      36: "adelaide",
      37: "brisbane",
      38: "tasmania",
      39: "iceland",
      40: "amsterdam",
      41: "athens",
      42: "barcelona",
      43: "berlin",
      44: "brussels",
      45: "budapest",
      46: "copenhagen",
      47: "dublin",
      48: "helsinki",
      49: "lisbon",
      50: "london",
      51: "madrid",
      52: "munich",
      53: "oslo",
      54: "paris",
      55: "prague",
      56: "reykjavik",
      57: "rome",
      58: "stockholm",
      59: "vienna",
      60: "warsaw",
      61: "zurich",
      62: "quebec",
      63: "ontario",
      64: "manitoba",
      65: "saskatchewan",
      66: "alberta",
      67: "british_columbia",
      68: "boise",
      69: "boston",
      70: "chicago",
      71: "dallas",
      72: "denver",
      73: "kansas_city",
      74: "las_vegas",
      75: "los_angeles",
      76: "miami",
      77: "minneapolis",
      78: "new_york",
      79: "new_orleans",
      80: "phoenix",
      81: "santa_fe",
      82: "seattle",
      83: "washington_dc",
      84: "us_arizona",
      85: "chita",
      86: "ekaterinburg",
      87: "irkutsk",
      88: "kaliningrad",
      89: "krasnoyarsk",
      90: "novosibirsk",
      91: "petropavlovsk_kamchatskiy",
      92: "samara",
      93: "vladivostok",
      94: "mexico_central",
      95: "mexico_mountain",
      96: "mexico_pacific",
      97: "cape_town",
      98: "winkhoek",
      99: "lagos",
      100: "riyahd",
      101: "venezuela",
      102: "australia_lh",
      103: "santiago",
      253: "manual",
      254: "automatic"
    },
    tire_exercise_name: {
      0: "flip"
    },
    tissue_model_type: {
      0: "zhl16c"
    },
    tone: {
      0: "off",
      1: "tone",
      2: "vibrate",
      3: "tone_and_vibrate"
    },
    total_body_exercise_name: {
      0: "burpee",
      1: "weighted_burpee",
      2: "burpee_box_jump",
      3: "weighted_burpee_box_jump",
      4: "high_pull_burpee",
      5: "man_makers",
      6: "one_arm_burpee",
      7: "squat_thrusts",
      8: "weighted_squat_thrusts",
      9: "squat_plank_push_up",
      10: "weighted_squat_plank_push_up",
      11: "standing_t_rotation_balance",
      12: "weighted_standing_t_rotation_balance",
      13: "barbell_burpee",
      15: "burpee_box_jump_over_yes_literally_jumping_over_the_box",
      16: "burpee_box_jump_step_up_over",
      17: "lateral_barbell_burpee",
      18: "total_body_burpee_over_bar",
      19: "burpee_box_jump_over",
      20: "burpee_wheelchair"
    },
    triceps_extension_exercise_name: {
      0: "bench_dip",
      1: "weighted_bench_dip",
      2: "body_weight_dip",
      3: "cable_kickback",
      4: "cable_lying_triceps_extension",
      5: "cable_overhead_triceps_extension",
      6: "dumbbell_kickback",
      7: "dumbbell_lying_triceps_extension",
      8: "ez_bar_overhead_triceps_extension",
      9: "incline_dip",
      10: "weighted_incline_dip",
      11: "incline_ez_bar_lying_triceps_extension",
      12: "lying_dumbbell_pullover_to_extension",
      13: "lying_ez_bar_triceps_extension",
      14: "lying_triceps_extension_to_close_grip_bench_press",
      15: "overhead_dumbbell_triceps_extension",
      16: "reclining_triceps_press",
      17: "reverse_grip_pressdown",
      18: "reverse_grip_triceps_pressdown",
      19: "rope_pressdown",
      20: "seated_barbell_overhead_triceps_extension",
      21: "seated_dumbbell_overhead_triceps_extension",
      22: "seated_ez_bar_overhead_triceps_extension",
      23: "seated_single_arm_overhead_dumbbell_extension",
      24: "single_arm_dumbbell_overhead_triceps_extension",
      25: "single_dumbbell_seated_overhead_triceps_extension",
      26: "single_leg_bench_dip_and_kick",
      27: "weighted_single_leg_bench_dip_and_kick",
      28: "single_leg_dip",
      29: "weighted_single_leg_dip",
      30: "static_lying_triceps_extension",
      31: "suspended_dip",
      32: "weighted_suspended_dip",
      33: "swiss_ball_dumbbell_lying_triceps_extension",
      34: "swiss_ball_ez_bar_lying_triceps_extension",
      35: "swiss_ball_ez_bar_overhead_triceps_extension",
      36: "tabletop_dip",
      37: "weighted_tabletop_dip",
      38: "triceps_extension_on_floor",
      39: "triceps_pressdown",
      40: "weighted_dip",
      41: "alternating_dumbbell_lying_triceps_extension",
      42: "triceps_press",
      43: "dumbbell_kickback_wheelchair",
      44: "overhead_dumbbell_triceps_extension_wheelchair"
    },
    turn_type: {
      0: "arriving_idx",
      1: "arriving_left_idx",
      2: "arriving_right_idx",
      3: "arriving_via_idx",
      4: "arriving_via_left_idx",
      5: "arriving_via_right_idx",
      6: "bear_keep_left_idx",
      7: "bear_keep_right_idx",
      8: "continue_idx",
      9: "exit_left_idx",
      10: "exit_right_idx",
      11: "ferry_idx",
      12: "roundabout45_idx",
      13: "roundabout90_idx",
      14: "roundabout135_idx",
      15: "roundabout180_idx",
      16: "roundabout225_idx",
      17: "roundabout270_idx",
      18: "roundabout315_idx",
      19: "roundabout360_idx",
      20: "roundabout_neg45_idx",
      21: "roundabout_neg90_idx",
      22: "roundabout_neg135_idx",
      23: "roundabout_neg180_idx",
      24: "roundabout_neg225_idx",
      25: "roundabout_neg270_idx",
      26: "roundabout_neg315_idx",
      27: "roundabout_neg360_idx",
      28: "roundabout_generic_idx",
      29: "roundabout_neg_generic_idx",
      30: "sharp_turn_left_idx",
      31: "sharp_turn_right_idx",
      32: "turn_left_idx",
      33: "turn_right_idx",
      34: "uturn_left_idx",
      35: "uturn_right_idx",
      36: "icon_inv_idx",
      37: "icon_idx_cnt"
    },
    user_local_id: {
      0: "local_min",
      15: "local_max",
      16: "stationary_min",
      255: "stationary_max",
      256: "portable_min",
      65534: "portable_max"
    },
    warm_up_exercise_name: {
      0: "quadruped_rocking",
      1: "neck_tilts",
      2: "ankle_circles",
      3: "ankle_dorsiflexion_with_band",
      4: "ankle_internal_rotation",
      5: "arm_circles",
      6: "bent_over_reach_to_sky",
      7: "cat_camel",
      8: "elbow_to_foot_lunge",
      9: "forward_and_backward_leg_swings",
      10: "groiners",
      11: "inverted_hamstring_stretch",
      12: "lateral_duck_under",
      13: "neck_rotations",
      14: "opposite_arm_and_leg_balance",
      15: "reach_roll_and_lift",
      16: "scorpion",
      17: "shoulder_circles",
      18: "side_to_side_leg_swings",
      19: "sleeper_stretch",
      20: "slide_out",
      21: "swiss_ball_hip_crossover",
      22: "swiss_ball_reach_roll_and_lift",
      23: "swiss_ball_windshield_wipers",
      24: "thoracic_rotation",
      25: "walking_high_kicks",
      26: "walking_high_knees",
      27: "walking_knee_hugs",
      28: "walking_leg_cradles",
      29: "walkout",
      30: "walkout_from_push_up_position",
      31: "biceps_stretch",
      32: "glutes_stretch",
      33: "standing_hamstring_stretch",
      34: "stretch90_90",
      35: "stretch_abs",
      36: "stretch_butterfly",
      37: "stretch_calf",
      38: "stretch_cat_cow",
      39: "stretch_childs_pose",
      40: "stretch_cobra",
      41: "stretch_forearms",
      42: "stretch_forward_glutes",
      43: "stretch_front_split",
      44: "stretch_hamstring",
      45: "stretch_hip_flexor_and_quad",
      46: "stretch_lat",
      47: "stretch_levator_scapulae",
      48: "stretch_lunge_with_spinal_twist",
      49: "stretch_lunging_hip_flexor",
      50: "stretch_lying_abduction",
      51: "stretch_lying_it_band",
      52: "stretch_lying_knee_to_chest",
      53: "stretch_lying_piriformis",
      54: "stretch_lying_spinal_twist",
      55: "stretch_neck",
      56: "stretch_obliques",
      57: "stretch_over_under_shoulder",
      58: "stretch_pectoral",
      59: "stretch_pigeon_pose",
      60: "stretch_piriformis",
      61: "stretch_quad",
      62: "stretch_scorpion",
      63: "stretch_shoulder",
      64: "stretch_side",
      65: "stretch_side_lunge",
      66: "stretch_side_split",
      67: "stretch_standing_it_band",
      68: "stretch_straddle",
      69: "stretch_triceps",
      70: "stretch_wall_chest_and_shoulder",
      71: "neck_rotations_wheelchair",
      72: "half_kneeling_arm_rotation",
      73: "three_way_ankle_mobilization",
      74: "ninety_ninety_hip_switch",
      75: "active_frog",
      76: "shoulder_sweeps",
      77: "ankle_lunges",
      78: "back_roll_foam_roller",
      79: "bear_crawl",
      80: "latissimus_dorsi_foam_roll",
      81: "reverse_t_hip_opener",
      82: "shoulder_rolls",
      83: "chest_openers",
      84: "triceps_stretch",
      85: "upper_back_stretch",
      86: "hip_circles",
      87: "ankle_stretch",
      88: "marching_in_place",
      89: "triceps_stretch_wheelchair",
      90: "upper_back_stretch_wheelchair"
    },
    watchface_mode: {
      0: "digital",
      1: "analog",
      2: "connect_iq",
      3: "disabled"
    },
    water_type: {
      0: "fresh",
      1: "salt",
      2: "en13319",
      3: "custom"
    },
    weather_report: {
      0: "current",
      1: "hourly_forecast",
      2: "daily_forecast"
    },
    weather_severe_type: {
      0: "unspecified",
      1: "tornado",
      2: "tsunami",
      3: "hurricane",
      4: "extreme_wind",
      5: "typhoon",
      6: "inland_hurricane",
      7: "hurricane_force_wind",
      8: "waterspout",
      9: "severe_thunderstorm",
      10: "wreckhouse_winds",
      11: "les_suetes_wind",
      12: "avalanche",
      13: "flash_flood",
      14: "tropical_storm",
      15: "inland_tropical_storm",
      16: "blizzard",
      17: "ice_storm",
      18: "freezing_rain",
      19: "debris_flow",
      20: "flash_freeze",
      21: "dust_storm",
      22: "high_wind",
      23: "winter_storm",
      24: "heavy_freezing_spray",
      25: "extreme_cold",
      26: "wind_chill",
      27: "cold_wave",
      28: "heavy_snow_alert",
      29: "lake_effect_blowing_snow",
      30: "snow_squall",
      31: "lake_effect_snow",
      32: "winter_weather",
      33: "sleet",
      34: "snowfall",
      35: "snow_and_blowing_snow",
      36: "blowing_snow",
      37: "snow_alert",
      38: "arctic_outflow",
      39: "freezing_drizzle",
      40: "storm",
      41: "storm_surge",
      42: "rainfall",
      43: "areal_flood",
      44: "coastal_flood",
      45: "lakeshore_flood",
      46: "excessive_heat",
      47: "heat",
      48: "weather",
      49: "high_heat_and_humidity",
      50: "humidex_and_health",
      51: "humidex",
      52: "gale",
      53: "freezing_spray",
      54: "special_marine",
      55: "squall",
      56: "strong_wind",
      57: "lake_wind",
      58: "marine_weather",
      59: "wind",
      60: "small_craft_hazardous_seas",
      61: "hazardous_seas",
      62: "small_craft",
      63: "small_craft_winds",
      64: "small_craft_rough_bar",
      65: "high_water_level",
      66: "ashfall",
      67: "freezing_fog",
      68: "dense_fog",
      69: "dense_smoke",
      70: "blowing_dust",
      71: "hard_freeze",
      72: "freeze",
      73: "frost",
      74: "fire_weather",
      75: "flood",
      76: "rip_tide",
      77: "high_surf",
      78: "smog",
      79: "air_quality",
      80: "brisk_wind",
      81: "air_stagnation",
      82: "low_water",
      83: "hydrological",
      84: "special_weather"
    },
    weather_severity: {
      0: "unknown",
      1: "warning",
      2: "watch",
      3: "advisory",
      4: "statement"
    },
    weather_status: {
      0: "clear",
      1: "partly_cloudy",
      2: "mostly_cloudy",
      3: "rain",
      4: "snow",
      5: "windy",
      6: "thunderstorms",
      7: "wintry_mix",
      8: "fog",
      11: "hazy",
      12: "hail",
      13: "scattered_showers",
      14: "scattered_thunderstorms",
      15: "unknown_precipitation",
      16: "light_rain",
      17: "heavy_rain",
      18: "light_snow",
      19: "heavy_snow",
      20: "light_rain_snow",
      21: "heavy_rain_snow",
      22: "cloudy"
    },
    weight: {
      65534: "calculating"
    },
    wkt_step_duration: {
      0: "time",
      1: "distance",
      2: "hr_less_than",
      3: "hr_greater_than",
      4: "calories",
      5: "open",
      6: "repeat_until_steps_cmplt",
      7: "repeat_until_time",
      8: "repeat_until_distance",
      9: "repeat_until_calories",
      10: "repeat_until_hr_less_than",
      11: "repeat_until_hr_greater_than",
      12: "repeat_until_power_less_than",
      13: "repeat_until_power_greater_than",
      14: "power_less_than",
      15: "power_greater_than",
      16: "training_peaks_tss",
      17: "repeat_until_power_last_lap_less_than",
      18: "repeat_until_max_power_last_lap_less_than",
      19: "power3s_less_than",
      20: "power10s_less_than",
      21: "power30s_less_than",
      22: "power3s_greater_than",
      23: "power10s_greater_than",
      24: "power30s_greater_than",
      25: "power_lap_less_than",
      26: "power_lap_greater_than",
      27: "repeat_until_training_peaks_tss",
      28: "repetition_time",
      29: "reps",
      31: "time_only"
    },
    wkt_step_target: {
      0: "speed",
      1: "heart_rate",
      2: "open",
      3: "cadence",
      4: "power",
      5: "grade",
      6: "resistance",
      7: "power3s",
      8: "power10s",
      9: "power30s",
      10: "power_lap",
      11: "swim_stroke",
      12: "speed_lap",
      13: "heart_rate_lap"
    },
    workout_capabilities: {
      1: "interval",
      2: "custom",
      4: "fitness_equipment",
      8: "firstbeat",
      16: "new_leaf",
      32: "tcx",
      128: "speed",
      256: "heart_rate",
      512: "distance",
      1024: "cadence",
      2048: "power",
      4096: "grade",
      8192: "resistance",
      16384: "protected"
    },
    workout_equipment: {
      0: "none",
      1: "swim_fins",
      2: "swim_kickboard",
      3: "swim_paddles",
      4: "swim_pull_buoy",
      5: "swim_snorkel"
    },
    workout_hr: {
      100: "bpm_offset"
    },
    workout_power: {
      1e3: "watts_offset"
    }
  };

  // node_modules/fit-file-parser/dist/fit.js
  var metersInOneKilometer = 1e3;
  var secondsInOneHour = 3600;
  var metersInOneMile = 1609.344;
  var centiBarsInOneBar = 100;
  var psiInOneBar = 14.5037738;
  var options = {
    speedUnits: {
      "m/s": { multiplier: 1, offset: 0 },
      "mph": { multiplier: secondsInOneHour / metersInOneMile, offset: 0 },
      "km/h": { multiplier: secondsInOneHour / metersInOneKilometer, offset: 0 }
    },
    lengthUnits: {
      m: { multiplier: 1, offset: 0 },
      mi: { multiplier: 1 / metersInOneMile, offset: 0 },
      km: { multiplier: 1 / metersInOneKilometer, offset: 0 }
    },
    temperatureUnits: {
      "celsius": { multiplier: 1, offset: 0 },
      "\xB0C": { multiplier: 1, offset: 0 },
      "kelvin": { multiplier: 1, offset: 273.15 },
      "fahrenheit": { multiplier: 9 / 5, offset: 32 }
    },
    pressureUnits: {
      cbar: { multiplier: centiBarsInOneBar, offset: 0 },
      bar: { multiplier: 1, offset: 0 },
      psi: { multiplier: psiInOneBar, offset: 0 }
    }
  };
  var FIT = {
    scConst: 180 / Math.pow(2, 31),
    options,
    messages: PROFILE_MESSAGES,
    types: PROFILE_TYPES
  };

  // node_modules/fit-file-parser/dist/messages.js
  function getFieldObject(fieldNum, messageNum) {
    const message = FIT.messages[messageNum];
    if (!message) {
      return {};
    }
    return message[fieldNum] || {};
  }
  function getMessageName(messageNum) {
    const message = FIT.messages[messageNum];
    return message ? message.name : "";
  }
  function getFitMessage(messageNum) {
    return {
      name: getMessageName(messageNum),
      getAttributes: (fieldNum) => getFieldObject(fieldNum, messageNum)
    };
  }
  function getFitMessageBaseType(inp) {
    return inp;
  }

  // node_modules/fit-file-parser/dist/raw-message-reader.js
  var FIT_BASE_TYPE_WIDTHS = /* @__PURE__ */ new Map([
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 4],
    [6, 4],
    [7, 1],
    [8, 4],
    [9, 8],
    [10, 1],
    [11, 2],
    [12, 4],
    [13, 1],
    [14, 8],
    [15, 8],
    [16, 8]
  ]);
  function getFitBaseTypeId(baseType) {
    if (!Number.isInteger(baseType) || baseType < 0 || baseType > 255) {
      return null;
    }
    if (baseType & 96) {
      return null;
    }
    const id = baseType & 31;
    return FIT_BASE_TYPE_WIDTHS.has(id) ? id : null;
  }

  // node_modules/fit-file-parser/dist/binary.js
  var CompressedLocalMsgNumMask = 96;
  var CompressedHeaderMask = 128;
  var CompressedTimestampMask = 31;
  var GarminTimeOffset = 6310656e5;
  var InvalidFieldData = /* @__PURE__ */ Symbol("invalid FIT field data");
  var formatTypeMetadata = /* @__PURE__ */ new Map();
  var uint8CompatibleTypes = /* @__PURE__ */ new Set(["enum", "uint8", "byte"]);
  function retainsRawMessages(options2) {
    return options2.includeRawMessages === true || Array.isArray(options2.includeRawMessages);
  }
  function retainsRawMessage(options2, globalMessageNumber) {
    return options2.includeRawMessages === true || Array.isArray(options2.includeRawMessages) && options2.includeRawMessages.includes(globalMessageNumber);
  }
  function getFitBaseType(baseType) {
    var _a;
    return (_a = FIT.types.fit_base_type[baseType]) !== null && _a !== void 0 ? _a : getFitBaseTypeId(baseType) === null ? void 0 : FIT.types.fit_base_type[baseType | 128];
  }
  function baseTypeSize(type) {
    switch (type) {
      case "enum":
      case "sint8":
      case "uint8":
      case "uint8z":
      case "byte":
        return 1;
      case "sint16":
      case "uint16":
      case "uint16z":
        return 2;
      case "sint32":
      case "uint32":
      case "uint32z":
      case "float32":
        return 4;
      case "float64":
        return 8;
      default:
        return void 0;
    }
  }
  function requiresBoundedEndianDataView(type, size) {
    const elementSize = baseTypeSize(type);
    return elementSize !== void 0 && size % elementSize !== 0;
  }
  function areProfileBaseTypesCompatible(profileType, wireType) {
    if (profileType === void 0 || profileType === wireType) {
      return true;
    }
    return uint8CompatibleTypes.has(String(profileType)) && uint8CompatibleTypes.has(String(wireType));
  }
  function addEndian(littleEndian, bytes) {
    let result = 0;
    if (!littleEndian)
      bytes.reverse();
    for (let i = 0; i < bytes.length; i++) {
      result += bytes[i] << (i << 3) >>> 0;
    }
    return result;
  }
  function readData(blob, dataView, fDef, startIndex) {
    var _a, _b;
    const rawType = (_b = (_a = fDef.rawType) !== null && _a !== void 0 ? _a : getFitBaseType(fDef.baseTypeNo)) !== null && _b !== void 0 ? _b : fDef.type;
    if (rawType === "string") {
      const temp = [];
      for (let i = 0; i < fDef.size; i++) {
        const byte = blob[startIndex + i];
        if (byte) {
          temp.push(byte);
        } else if (fDef.isDeveloperField !== true) {
          break;
        }
      }
      return import_buffer.Buffer.from(temp).toString("utf-8");
    }
    const elementSize = baseTypeSize(rawType);
    if (elementSize === void 0) {
      return InvalidFieldData;
    }
    if (fDef.size < elementSize || fDef.size % elementSize !== 0 || startIndex < 0 || startIndex + fDef.size > blob.length || startIndex + fDef.size > dataView.byteLength) {
      return InvalidFieldData;
    }
    const isArray = fDef.array === true || String(fDef.type).endsWith("_array") || fDef.type === "exercise_category_array" || fDef.isDeveloperField === true && fDef.size > elementSize;
    const elementCount = isArray ? fDef.size / elementSize : 1;
    const values = [];
    for (let elementIndex = 0; elementIndex < elementCount; elementIndex++) {
      const offset = startIndex + elementIndex * elementSize;
      switch (rawType) {
        case "sint8": {
          const value = blob[offset];
          values.push(value > 127 ? value - 256 : value);
          break;
        }
        case "sint16":
          values.push(dataView.getInt16(offset, fDef.littleEndian));
          break;
        case "uint16":
        case "uint16z":
          values.push(dataView.getUint16(offset, fDef.littleEndian));
          break;
        case "sint32":
          values.push(dataView.getInt32(offset, fDef.littleEndian));
          break;
        case "uint32":
        case "uint32z":
          values.push(dataView.getUint32(offset, fDef.littleEndian));
          break;
        case "float32":
          values.push(dataView.getFloat32(offset, fDef.littleEndian));
          break;
        case "float64":
          values.push(dataView.getFloat64(offset, fDef.littleEndian));
          break;
        default:
          values.push(blob[offset]);
          break;
      }
    }
    return isArray ? values : values[0];
  }
  function formatByType(data, type, scale, offset, units) {
    switch (type) {
      case "date_time":
      case "local_date_time":
        return new Date(data * 1e3 + GarminTimeOffset);
      case "sint32":
        return units === "semicircles" ? data * FIT.scConst : scale ? data / scale + offset : data;
      case "sint8":
      case "uint8":
      case "uint8z":
      case "sint16":
      case "uint16":
      case "uint16z":
      case "uint32":
      case "uint32z":
      case "float32":
      case "float64":
        return scale ? data / scale + offset : data;
      case "uint32_array":
      case "uint16_array":
      case "uint8_array":
        if (Array.isArray(data)) {
          const baseType = type.replace("_array", "");
          return data.map((dataItem) => {
            if (isInvalidValue(dataItem, baseType)) {
              return null;
            }
            return scale ? dataItem / scale + offset : dataItem;
          });
        }
        return scale ? data / scale + offset : data;
      case "exercise_category_array":
        if (Array.isArray(data)) {
          return data.map((dataItem) => {
            if (isInvalidValue(dataItem, "uint16")) {
              return null;
            }
            return formatByType(dataItem, "exercise_category", scale, offset);
          });
        }
        return formatByType(data, "exercise_category", scale, offset);
      default: {
        const typeMap = FIT.types[type];
        if (!typeMap) {
          return data;
        }
        let metadata = formatTypeMetadata.get(type);
        if (!metadata) {
          const entries = [];
          let hasMask = false;
          for (const key in typeMap) {
            if (key in typeMap) {
              const value = typeMap[key];
              entries.push([key, value]);
              if (String(value) === "mask") {
                hasMask = true;
              }
            }
          }
          metadata = { entries, hasMask, typeMap };
          formatTypeMetadata.set(type, metadata);
        }
        if (!metadata.hasMask) {
          const mapped = metadata.typeMap[String(data)];
          return mapped === void 0 ? data : mapped;
        }
        const dataItem = {};
        for (const [key, value] of metadata.entries) {
          if (value === "mask") {
            dataItem.value = data & Number(key);
          } else {
            dataItem[value] = (data & Number(key)) !== 0;
          }
        }
        return dataItem;
      }
    }
  }
  function isInvalidValue(data, type) {
    switch (type) {
      case "enum":
        return data === 255;
      case "sint8":
        return data === 127;
      case "uint8":
        return data === 255;
      case "sint16":
        return data === 32767;
      case "uint16":
        return data === 65535;
      case "sint32":
        return data === 2147483647;
      case "uint32":
        return data === 4294967295;
      case "string":
        return data === 0;
      case "float32":
        return Number.isNaN(data);
      case "float64":
        return Number.isNaN(data);
      case "uint8z":
        return data === 0;
      case "uint16z":
        return data === 0;
      case "uint32z":
        return data === 0;
      case "byte":
        return data === 255;
      case "sint64":
        return data === 9223372036854776e3;
      case "uint64":
        return data === 18446744073709552e3;
      case "uint64z":
        return data === 0;
      default:
        return false;
    }
  }
  function isInvalidBaseTypeValue(data, baseTypeNo) {
    if (Array.isArray(data)) {
      return false;
    }
    const baseType = getFitBaseType(baseTypeNo);
    return typeof baseType === "string" ? isInvalidValue(data, baseType) : false;
  }
  function formatFieldValue(data, fDef, options2, fields) {
    var _a, _b, _c, _d;
    const field = fDef.name;
    const scale = (_a = fDef.scale) !== null && _a !== void 0 ? _a : null;
    const offset = (_b = fDef.offset) !== null && _b !== void 0 ? _b : 0;
    if (Array.isArray(data) && !String(fDef.type).endsWith("_array") && fDef.type !== "exercise_category_array") {
      const rawType = (_d = (_c = fDef.rawType) !== null && _c !== void 0 ? _c : getFitBaseType(fDef.baseTypeNo)) !== null && _d !== void 0 ? _d : fDef.type;
      return data.map((item) => {
        if (isInvalidValue(item, rawType)) {
          return null;
        }
        return applyOptions(formatByType(item, fDef.type, scale, offset, fDef.units), field, options2, fields);
      });
    }
    return applyOptions(formatByType(data, fDef.type, scale, offset, fDef.units), field, options2, fields);
  }
  function isOutputFieldName(field) {
    return field !== "unknown" && field !== "" && field !== void 0;
  }
  function convertTo(data, unitsList, unitName) {
    const options2 = FIT.options[unitsList];
    const unit = options2[unitName];
    return unit ? data * unit.multiplier + unit.offset : data;
  }
  function applyOptions(data, field, options2, fields) {
    switch (field) {
      case "device_type": {
        const isLocal = fields.source_type === "local" || fields.source_type === 5;
        const isBLE = fields.source_type === "bluetooth_low_energy" || fields.source_type === 3 || fields.source_type === "bluetooth" || fields.source_type === 2;
        const isANT = fields.source_type === "antplus" || fields.source_type === 1 || fields.source_type === "ant" || fields.source_type === 0;
        if (isLocal) {
          return FIT.types.local_device_type[data] || data;
        }
        if (isBLE) {
          return FIT.types.ble_device_type[data] || data;
        }
        if (isANT) {
          return FIT.types.antplus_device_type[data] || data;
        }
        return data;
      }
      case "speed":
      case "enhanced_speed":
      case "vertical_speed":
      case "avg_speed":
      case "avg_grade_adjusted_speed":
      case "max_speed":
      case "speed1s":
      case "ball_speed":
      case "enhanced_avg_speed":
      case "enhanced_max_speed":
      case "avg_pos_vertical_speed":
      case "max_pos_vertical_speed":
      case "avg_neg_vertical_speed":
      case "max_neg_vertical_speed":
        return convertTo(data, "speedUnits", options2.speedUnit);
      case "distance":
      case "total_distance":
      case "enhanced_avg_altitude":
      case "enhanced_min_altitude":
      case "enhanced_max_altitude":
      case "enhanced_altitude":
      case "height":
      case "odometer":
      case "avg_stroke_distance":
      case "min_altitude":
      case "avg_altitude":
      case "max_altitude":
      case "total_ascent":
      case "total_descent":
      case "altitude":
      case "cycle_length":
      case "auto_wheelsize":
      case "custom_wheelsize":
      case "gps_accuracy":
        return convertTo(data, "lengthUnits", options2.lengthUnit);
      case "temperature":
      case "min_temperature":
      case "temperature_min":
      case "avg_temperature":
      case "max_temperature":
      case "temperature_max":
        return convertTo(data, "temperatureUnits", options2.temperatureUnit);
      case "pressure":
      case "start_pressure":
      case "end_pressure":
        return convertTo(data, "pressureUnits", options2.pressureUnit);
      case "ant_id": {
        const n1 = data >>> 28 & 15;
        const n2 = data >>> 24 & 15;
        const n3 = data >>> 16 & 255;
        const n4 = data & 65535;
        return `${n1.toString(16).toUpperCase()}-${n2.toString(16).toUpperCase()}-${n3.toString(16).toUpperCase().padStart(2, "0")}-${n4.toString(16).toUpperCase().padStart(4, "0")}`;
      }
      default:
        return data;
    }
  }
  function resolveDeveloperFieldDefinition(developerFieldDef, littleEndian, developerFields, options2) {
    var _a, _b, _c, _d, _e, _f, _g;
    const description = (_a = developerFields[developerFieldDef.developerDataIndex]) === null || _a === void 0 ? void 0 : _a[developerFieldDef.fieldDefinitionNumber];
    if (!description) {
      developerFieldDef.resolvedFieldDef = void 0;
      developerFieldDef.resolvedFrom = void 0;
      return void 0;
    }
    if (developerFieldDef.resolvedFrom === description && developerFieldDef.resolvedFieldDef) {
      return developerFieldDef.resolvedFieldDef;
    }
    const describedBaseType = description.fit_base_type_id;
    const baseType = typeof describedBaseType === "number" ? describedBaseType : Number((_b = Object.entries(FIT.types.fit_base_type).find(([, typeName]) => typeName === describedBaseType)) === null || _b === void 0 ? void 0 : _b[0]);
    const type = getFitBaseType(baseType);
    if (!Number.isInteger(baseType) || type === void 0) {
      developerFieldDef.resolvedFieldDef = void 0;
      developerFieldDef.resolvedFrom = void 0;
      if (options2.force || retainsRawMessages(options2)) {
        return void 0;
      }
      throw new Error(`Unsupported base type for developer data index ${developerFieldDef.developerDataIndex}, field ${developerFieldDef.fieldDefinitionNumber}`);
    }
    const resolvedFieldDef = {
      type,
      rawType: type,
      fDefNo: developerFieldDef.fieldDefinitionNumber,
      size: developerFieldDef.size,
      array: type !== "string" && developerFieldDef.size > ((_c = baseTypeSize(type)) !== null && _c !== void 0 ? _c : developerFieldDef.size),
      endianAbility: (baseType & 128) === 128,
      littleEndian,
      baseTypeNo: baseType,
      name: (_d = description.field_name) !== null && _d !== void 0 ? _d : "",
      dataType: getFitMessageBaseType(baseType & 15),
      scale: (_e = description.scale) !== null && _e !== void 0 ? _e : 1,
      // FIT developer-field descriptions use `raw / scale - offset`. This
      // parser's formatter retains the legacy equivalent signed offset and adds
      // it after scaling.
      offset: -((_f = description.offset) !== null && _f !== void 0 ? _f : 0),
      units: (_g = description.units) !== null && _g !== void 0 ? _g : "",
      requiresBoundedDataView: requiresBoundedEndianDataView(type, developerFieldDef.size),
      developerDataIndex: developerFieldDef.developerDataIndex,
      isDeveloperField: true
    };
    developerFieldDef.resolvedFieldDef = resolvedFieldDef;
    developerFieldDef.resolvedFrom = description;
    return resolvedFieldDef;
  }
  function recordError(message, byteOffset, recordHeader) {
    return Object.assign(new Error(message), Object.assign({ byteOffset }, recordHeader === void 0 ? {} : { recordHeader }));
  }
  function readRecord(blob, messageTypes, developerFields, startIndex, options2, startDate, pausedTime, dataView = new DataView(blob.buffer, blob.byteOffset, blob.byteLength), decoderState = {}, dataEnd = dataView.byteLength) {
    var _a, _b, _c;
    if (startIndex < 0 || startIndex >= dataEnd) {
      throw recordError("Invalid FIT record bounds", startIndex);
    }
    const recordHeader = blob[startIndex];
    let localMessageType = recordHeader & 15;
    const isCompressedTimestamp = (recordHeader & CompressedHeaderMask) === CompressedHeaderMask;
    const reservedHeaderBit = !isCompressedTimestamp && (recordHeader & 16) !== 0;
    const strictHeaders = options2.strict || retainsRawMessages(options2);
    if (isCompressedTimestamp) {
      localMessageType = (recordHeader & CompressedLocalMsgNumMask) >> 5;
    } else if ((recordHeader & 64) === 64) {
      const requireCompleteDefinition = strictHeaders || reservedHeaderBit;
      if (requireCompleteDefinition && startIndex + 6 > dataEnd) {
        throw recordError("Invalid FIT definition bounds", startIndex, recordHeader);
      }
      const hasDeveloperData = (recordHeader & 32) === 32;
      const lEnd = blob[startIndex + 2] === 0;
      const numberOfFields = blob[startIndex + 5];
      const nativeDefinitionsEnd = startIndex + 6 + numberOfFields * 3;
      if (requireCompleteDefinition && (strictHeaders && reservedHeaderBit || blob[startIndex + 1] !== 0 || blob[startIndex + 2] > 1 || nativeDefinitionsEnd > dataEnd || hasDeveloperData && nativeDefinitionsEnd + 1 > dataEnd)) {
        throw recordError("Invalid FIT definition", startIndex, recordHeader);
      }
      const numberOfDeveloperDataFields = hasDeveloperData ? blob[startIndex + 5 + numberOfFields * 3 + 1] : 0;
      const definitionEnd = nativeDefinitionsEnd + (hasDeveloperData ? 1 + numberOfDeveloperDataFields * 3 : 0);
      if (requireCompleteDefinition && definitionEnd > dataEnd) {
        throw recordError("Invalid FIT developer definition bounds", startIndex, recordHeader);
      }
      const mTypeDef = {
        littleEndian: lEnd,
        globalMessageNumber: addEndian(lEnd, [
          blob[startIndex + 3],
          blob[startIndex + 4]
        ]),
        numberOfFields: numberOfFields + numberOfDeveloperDataFields,
        fieldDefs: [],
        developerFieldDefs: [],
        rawData: [],
        // A later data header may use the reserved bit with an ordinary
        // definition. Do not extend legacy partial-record recovery to that case.
        completeDefinition: startIndex + 6 <= dataEnd && blob[startIndex + 1] === 0 && blob[startIndex + 2] <= 1 && definitionEnd <= dataEnd,
        reservedHeaderBit
      };
      const message2 = getFitMessage(mTypeDef.globalMessageNumber);
      for (let i = 0; i < numberOfFields; i++) {
        const fDefIndex = startIndex + 6 + i * 3;
        const baseType = blob[fDefIndex + 2];
        const fieldNumber = blob[fDefIndex];
        const fieldSize = blob[fDefIndex + 1];
        const wireType = getFitBaseType(baseType);
        const { field, type, baseType: profileBaseType, array, scale, offset, units } = message2.getAttributes(blob[fDefIndex]);
        const unsignedTemperature = mTypeDef.globalMessageNumber === 20 && fieldNumber === 13 && fieldSize === 1 && profileBaseType === "sint8" && wireType === "uint8";
        const profileCompatible = unsignedTemperature || areProfileBaseTypesCompatible(profileBaseType, wireType);
        const fDef = {
          type: profileCompatible ? type : wireType !== null && wireType !== void 0 ? wireType : "",
          rawType: wireType,
          fDefNo: fieldNumber,
          size: fieldSize,
          array: profileCompatible ? array === true || String(type).endsWith("_array") : false,
          endianAbility: (baseType & 128) === 128,
          littleEndian: lEnd,
          baseTypeNo: baseType,
          name: profileCompatible ? field : "",
          dataType: getFitMessageBaseType(baseType & 15),
          scale: profileCompatible ? scale : null,
          offset: profileCompatible ? offset : 0,
          units: profileCompatible ? units : "",
          requiresBoundedDataView: requiresBoundedEndianDataView(wireType, fieldSize)
        };
        mTypeDef.fieldDefs.push(fDef);
      }
      for (let i = 0; i < numberOfDeveloperDataFields; i++) {
        const fDefIndex = startIndex + 6 + numberOfFields * 3 + 1 + i * 3;
        (_a = mTypeDef.developerFieldDefs) === null || _a === void 0 ? void 0 : _a.push({
          fieldDefinitionNumber: blob[fDefIndex],
          size: blob[fDefIndex + 1],
          developerDataIndex: blob[fDefIndex + 2]
        });
      }
      mTypeDef.rawData = Array.from({ length: mTypeDef.numberOfFields }, () => InvalidFieldData);
      messageTypes[localMessageType] = mTypeDef;
      const nextIndex = startIndex + 6 + mTypeDef.numberOfFields * 3;
      const nextIndexWithDeveloperData = nextIndex + 1;
      return {
        messageType: "definition",
        nextIndex: hasDeveloperData ? nextIndexWithDeveloperData : nextIndex
      };
    }
    if (!isCompressedTimestamp && ((recordHeader & 32) !== 0 || strictHeaders && reservedHeaderBit)) {
      throw recordError("Invalid FIT data record header", startIndex, recordHeader);
    }
    const messageType = messageTypes[localMessageType];
    if (!messageType) {
      throw Object.assign(recordError("FIT data record has no local definition", startIndex, recordHeader), {
        localMessageType
      });
    }
    const reservedHeaderCompatibility = reservedHeaderBit || messageType.reservedHeaderBit;
    if (reservedHeaderCompatibility && !messageType.completeDefinition) {
      throw recordError("Invalid FIT definition for reserved header compatibility", startIndex, recordHeader);
    }
    let messageSize = 0;
    let readDataFromIndex = startIndex + 1;
    const fields = {};
    const message = getFitMessage(messageType.globalMessageNumber);
    const developerFieldDefs = (_b = messageType.developerFieldDefs) !== null && _b !== void 0 ? _b : [];
    const totalFieldCount = messageType.fieldDefs.length + developerFieldDefs.length;
    const includeRawMessage = retainsRawMessage(options2, messageType.globalMessageNumber);
    const includeRawDeveloperFields = options2.includeRawDeveloperFields === true || Array.isArray(options2.includeRawDeveloperFields) && options2.includeRawDeveloperFields.includes(messageType.globalMessageNumber);
    const rawFields = includeRawMessage ? [] : void 0;
    const rawDeveloperFields = includeRawDeveloperFields || includeRawMessage ? [] : void 0;
    const unmappedFields = options2.includeUnmappedMessages ? [] : void 0;
    const unmappedDeveloperFields = options2.includeUnmappedMessages ? [] : void 0;
    if (strictHeaders || reservedHeaderCompatibility) {
      const nativeSize = messageType.fieldDefs.reduce((total, field, index) => total + (isCompressedTimestamp && index === 0 && field.fDefNo === 253 ? 0 : field.size), 0);
      const developerSize = developerFieldDefs.reduce((total, field) => total + field.size, 0);
      if (startIndex + 1 + nativeSize + developerSize > dataEnd) {
        throw recordError("Invalid FIT data record bounds", startIndex, recordHeader);
      }
    }
    const rawData = (_c = messageType.rawData) !== null && _c !== void 0 ? _c : messageType.rawData = Array.from({ length: totalFieldCount }, () => InvalidFieldData);
    let validFieldCount = 0;
    for (let i = 0; i < messageType.fieldDefs.length; i++) {
      const fDef = messageType.fieldDefs[i];
      if (isCompressedTimestamp && i === 0 && fDef.fDefNo === 253) {
        rawData[i] = InvalidFieldData;
        continue;
      }
      const unsignedTemperature = messageType.globalMessageNumber === 20 && fDef.fDefNo === 13 && fDef.size === 1 && fDef.type === "sint8" && fDef.rawType === "uint8";
      const preserveNative = !isOutputFieldName(fDef.name) || unsignedTemperature;
      if ((rawFields || unmappedFields && preserveNative) && readDataFromIndex + fDef.size <= dataEnd) {
        const rawField = {
          fieldDefinitionNumber: fDef.fDefNo,
          baseType: fDef.baseTypeNo,
          rawValue: Array.from(blob.subarray(readDataFromIndex, readDataFromIndex + fDef.size))
        };
        rawFields === null || rawFields === void 0 ? void 0 : rawFields.push(rawField);
        if (preserveNative) {
          unmappedFields === null || unmappedFields === void 0 ? void 0 : unmappedFields.push(rawField);
        }
      }
      const data = unsignedTemperature && blob[readDataFromIndex] >= 127 ? InvalidFieldData : readData(blob, dataView, fDef, readDataFromIndex);
      if (data !== InvalidFieldData && !isInvalidValue(data, fDef.type) && !isInvalidBaseTypeValue(data, fDef.baseTypeNo)) {
        rawData[i] = data;
        validFieldCount++;
        if (!isCompressedTimestamp && fDef.fDefNo === 253) {
          decoderState.lastTimestamp = typeof data === "number" ? data : void 0;
        }
      } else {
        rawData[i] = InvalidFieldData;
        if (!isCompressedTimestamp && fDef.fDefNo === 253) {
          decoderState.lastTimestamp = void 0;
        }
      }
      readDataFromIndex += fDef.size;
      messageSize += fDef.size;
    }
    for (let i = 0; i < developerFieldDefs.length; i++) {
      const developerFieldDef = developerFieldDefs[i];
      const rawDataIndex = messageType.fieldDefs.length + i;
      const fDef = resolveDeveloperFieldDefinition(developerFieldDef, messageType.littleEndian, developerFields, options2);
      const preserveDeveloper = !fDef || !isOutputFieldName(fDef.name);
      if ((rawDeveloperFields || unmappedDeveloperFields && preserveDeveloper) && readDataFromIndex + developerFieldDef.size <= dataEnd) {
        const rawDeveloperField = {
          developerDataIndex: developerFieldDef.developerDataIndex,
          fieldDefinitionNumber: developerFieldDef.fieldDefinitionNumber,
          rawValue: Array.from(blob.subarray(readDataFromIndex, readDataFromIndex + developerFieldDef.size))
        };
        rawDeveloperFields === null || rawDeveloperFields === void 0 ? void 0 : rawDeveloperFields.push(rawDeveloperField);
        if (preserveDeveloper) {
          unmappedDeveloperFields === null || unmappedDeveloperFields === void 0 ? void 0 : unmappedDeveloperFields.push(rawDeveloperField);
        }
      }
      if (fDef) {
        const data = readData(blob, dataView, fDef, readDataFromIndex);
        if (data !== InvalidFieldData && !isInvalidValue(data, fDef.type) && !isInvalidBaseTypeValue(data, fDef.baseTypeNo)) {
          rawData[rawDataIndex] = data;
          validFieldCount++;
        } else {
          rawData[rawDataIndex] = InvalidFieldData;
        }
      } else {
        rawData[rawDataIndex] = InvalidFieldData;
      }
      readDataFromIndex += developerFieldDef.size;
      messageSize += developerFieldDef.size;
    }
    for (let i = 0; i < messageType.fieldDefs.length; i++) {
      const data = rawData[i];
      if (data === InvalidFieldData) {
        continue;
      }
      const fDef = messageType.fieldDefs[i];
      if (isOutputFieldName(fDef.name)) {
        fields[fDef.name] = data;
      }
    }
    for (let i = 0; i < developerFieldDefs.length; i++) {
      const data = rawData[messageType.fieldDefs.length + i];
      const fDef = developerFieldDefs[i].resolvedFieldDef;
      if (data === InvalidFieldData || !fDef) {
        continue;
      }
      const field = fDef.name;
      if (field !== "unknown" && field !== "") {
        fields[field] = data;
      }
    }
    for (let i = 0; i < messageType.fieldDefs.length; i++) {
      const data = rawData[i];
      if (data === InvalidFieldData) {
        continue;
      }
      const fDef = messageType.fieldDefs[i];
      if (isOutputFieldName(fDef.name)) {
        fields[fDef.name] = formatFieldValue(data, fDef, options2, fields);
      }
    }
    for (let i = 0; i < developerFieldDefs.length; i++) {
      const data = rawData[messageType.fieldDefs.length + i];
      const fDef = developerFieldDefs[i].resolvedFieldDef;
      if (data === InvalidFieldData || !fDef) {
        continue;
      }
      const field = fDef.name;
      if (field !== "unknown" && field !== "") {
        fields[field] = formatFieldValue(data, fDef, options2, fields);
      }
    }
    let compressedTimestamp;
    if (isCompressedTimestamp) {
      const previousTimestamp = decoderState.lastTimestamp;
      if (previousTimestamp === void 0) {
        if (!options2.force || options2.strict) {
          throw recordError("Compressed timestamp requires a previous timestamp", startIndex, recordHeader);
        }
      } else {
        const timeOffset = recordHeader & CompressedTimestampMask;
        const previousOffset = previousTimestamp & CompressedTimestampMask;
        const rollover = timeOffset < previousOffset ? 32 : 0;
        const timestamp = previousTimestamp - previousOffset + timeOffset + rollover;
        if (timestamp >= 4294967295) {
          throw recordError("Compressed timestamp exceeds FIT uint32 range", startIndex, recordHeader);
        }
        decoderState.lastTimestamp = timestamp;
        compressedTimestamp = timestamp;
        fields.timestamp = new Date(timestamp * 1e3 + GarminTimeOffset);
        validFieldCount++;
      }
    }
    if (validFieldCount > 0 && message.name === "record" && options2.elapsedRecordField) {
      fields.elapsed_time = (fields.timestamp - (startDate || 0)) / 1e3;
      fields.timer_time = fields.elapsed_time - pausedTime;
    }
    if (message.name === "field_description" && Number.isInteger(fields.developer_data_index) && fields.developer_data_index >= 0 && fields.developer_data_index <= 255 && Number.isInteger(fields.field_definition_number) && fields.field_definition_number >= 0 && fields.field_definition_number <= 255) {
      developerFields[fields.developer_data_index] = developerFields[fields.developer_data_index] || [];
      developerFields[fields.developer_data_index][fields.field_definition_number] = fields;
    }
    if (message.name === "monitoring") {
      const timestampFieldIndex = messageType.fieldDefs.findIndex((fieldDefinition) => fieldDefinition.fDefNo === 253);
      const rawTimestamp = timestampFieldIndex >= 0 ? rawData[timestampFieldIndex] : InvalidFieldData;
      if (rawTimestamp !== InvalidFieldData && typeof rawTimestamp === "number") {
        decoderState.monitoringTimestamp = rawTimestamp;
        fields.timestamp = new Date(rawTimestamp * 1e3 + GarminTimeOffset);
      } else if (fields.timestamp16 && decoderState.monitoringTimestamp !== void 0 && !fields.timestamp) {
        decoderState.monitoringTimestamp += fields.timestamp16 - (decoderState.monitoringTimestamp & 65535) & 65535;
        fields.timestamp = new Date(decoderState.monitoringTimestamp * 1e3 + GarminTimeOffset);
      }
    }
    return {
      globalMessageNumber: messageType.globalMessageNumber,
      littleEndian: messageType.littleEndian,
      compressedTimestamp,
      messageType: message.name,
      nextIndex: startIndex + messageSize + 1,
      message: fields,
      rawFields,
      rawDeveloperFields,
      unmappedFields: unmappedFields && unmappedFields.length > 0 ? unmappedFields : void 0,
      unmappedDeveloperFields: unmappedDeveloperFields && unmappedDeveloperFields.length > 0 ? unmappedDeveloperFields : void 0
    };
  }
  function calculateCRC(blob, start, end) {
    const crcTable = [
      0,
      52225,
      55297,
      5120,
      61441,
      15360,
      10240,
      58369,
      40961,
      27648,
      30720,
      46081,
      20480,
      39937,
      34817,
      17408
    ];
    let crc = 0;
    for (let i = start; i < end; i++) {
      const byteVal = blob[i];
      let tmp = crcTable[crc & 15];
      crc = crc >> 4 & 4095;
      crc = crc ^ tmp ^ crcTable[byteVal & 15];
      tmp = crcTable[crc & 15];
      crc = crc >> 4 & 4095;
      crc = crc ^ tmp ^ crcTable[byteVal >> 4 & 15];
    }
    return crc;
  }

  // node_modules/fit-file-parser/dist/helper.js
  function timestampValue(value) {
    if (value === void 0 || value === null) {
      return void 0;
    }
    const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime();
    return Number.isFinite(timestamp) ? timestamp : void 0;
  }
  function mapDataIntoLap(inputLaps, lapKey, data) {
    var _a;
    const laps = [...inputLaps];
    let index = 0;
    for (let i = 0; i < laps.length; i++) {
      const nextLap = laps[i + 1];
      const tempData = [];
      const nextLapStartTime = timestampValue(nextLap === null || nextLap === void 0 ? void 0 : nextLap.start_time);
      for (let j = index; j < data.length; j++) {
        const row = data[j];
        if (nextLap && nextLapStartTime !== void 0) {
          const timestamp = timestampValue((_a = row.timestamp) !== null && _a !== void 0 ? _a : row.start_time);
          if (timestamp === void 0 || nextLapStartTime > timestamp) {
            tempData.push(row);
            index = j + 1;
          } else if (nextLapStartTime <= timestamp) {
            index = j;
            break;
          }
        } else {
          tempData.push(row);
          index = j + 1;
        }
      }
      if (!laps[i][lapKey]) {
        laps[i][lapKey] = tempData;
      }
    }
    return laps;
  }
  function mapDataIntoSession(inputSessions, laps) {
    const sessions = [...inputSessions];
    let lapIndex = 0;
    for (let i = 0; i < sessions.length; i++) {
      const nextSession = sessions[i + 1];
      const tempLaps = [];
      const nextSessionStartTime = timestampValue(nextSession === null || nextSession === void 0 ? void 0 : nextSession.start_time);
      for (let j = lapIndex; j < laps.length; j++) {
        const lap = laps[j];
        if (nextSession && nextSessionStartTime !== void 0) {
          const lapStartTime = timestampValue(lap.start_time);
          if (lapStartTime === void 0 || nextSessionStartTime > lapStartTime) {
            tempLaps.push(lap);
            lapIndex = j + 1;
          } else if (nextSessionStartTime <= lapStartTime) {
            lapIndex = j;
            break;
          }
        } else {
          tempLaps.push(lap);
          lapIndex = j + 1;
        }
      }
      if (!sessions[i].laps) {
        sessions[i].laps = tempLaps;
      }
    }
    return sessions;
  }

  // node_modules/fit-file-parser/dist/fit-encoder.js
  var BIGINT_ZERO = BigInt(0);
  var BIGINT_EIGHT = BigInt(8);
  var BIGINT_BYTE_MASK = BigInt(255);
  var UINT64_MAX = BigInt("18446744073709551615");
  var UINT64_MODULUS = BigInt("18446744073709551616");
  var SINT64_MIN = BigInt("-9223372036854775808");
  var SINT64_MAX = BigInt("9223372036854775807");
  var FitBaseType;
  (function(FitBaseType2) {
    FitBaseType2[FitBaseType2["Enum"] = 0] = "Enum";
    FitBaseType2[FitBaseType2["Sint8"] = 1] = "Sint8";
    FitBaseType2[FitBaseType2["Uint8"] = 2] = "Uint8";
    FitBaseType2[FitBaseType2["String"] = 7] = "String";
    FitBaseType2[FitBaseType2["Uint8z"] = 10] = "Uint8z";
    FitBaseType2[FitBaseType2["Byte"] = 13] = "Byte";
    FitBaseType2[FitBaseType2["Sint16"] = 131] = "Sint16";
    FitBaseType2[FitBaseType2["Uint16"] = 132] = "Uint16";
    FitBaseType2[FitBaseType2["Sint32"] = 133] = "Sint32";
    FitBaseType2[FitBaseType2["Uint32"] = 134] = "Uint32";
    FitBaseType2[FitBaseType2["Float32"] = 136] = "Float32";
    FitBaseType2[FitBaseType2["Float64"] = 137] = "Float64";
    FitBaseType2[FitBaseType2["Uint16z"] = 139] = "Uint16z";
    FitBaseType2[FitBaseType2["Uint32z"] = 140] = "Uint32z";
    FitBaseType2[FitBaseType2["Sint64"] = 142] = "Sint64";
    FitBaseType2[FitBaseType2["Uint64"] = 143] = "Uint64";
    FitBaseType2[FitBaseType2["Uint64z"] = 144] = "Uint64z";
  })(FitBaseType || (FitBaseType = {}));

  // node_modules/fit-file-parser/dist/profile-lookup.js
  function normalizeProfileName(value) {
    return value.trim().toLowerCase().replace(/[\s_-]/g, "");
  }
  function createProfileIdMap(mapping) {
    return new Map(Object.entries(mapping).filter((entry) => typeof entry[1] === "string").map(([id, name]) => [normalizeProfileName(name), Number(id)]));
  }
  var FIT_PROFILE_SPORT_IDS = createProfileIdMap(FIT_PROFILE_SPORTS);
  var FIT_PROFILE_SUB_SPORT_IDS = createProfileIdMap(FIT_PROFILE_SUB_SPORTS);
  var FIT_PROFILE_COURSE_POINT_IDS = createProfileIdMap(FIT_PROFILE_COURSE_POINTS);

  // node_modules/fit-file-parser/dist/fit-parser.js
  var __awaiter = function(thisArg, _arguments, P, generator) {
    function adopt(value) {
      return value instanceof P ? value : new P(function(resolve) {
        resolve(value);
      });
    }
    return new (P || (P = Promise))(function(resolve, reject) {
      function fulfilled(value) {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      }
      function rejected(value) {
        try {
          step(generator["throw"](value));
        } catch (e) {
          reject(e);
        }
      }
      function step(result) {
        result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected);
      }
      step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
  };
  function hasFitHeader(blob, start) {
    const headerLength = blob[start];
    return blob.length - start >= headerLength && (headerLength === 12 || headerLength === 14) && blob[start + 8] === 46 && blob[start + 9] === 70 && blob[start + 10] === 73 && blob[start + 11] === 84;
  }
  var FitParser = class {
    /** Creates a parser with shared options for subsequent calls; decoder state is local to each file. */
    constructor(options2 = {}) {
      var _a, _b, _c, _d, _e;
      this.options = {
        force: options2.force != null ? options2.force : true,
        strict: (_a = options2.strict) !== null && _a !== void 0 ? _a : false,
        speedUnit: options2.speedUnit || "m/s",
        lengthUnit: options2.lengthUnit || "m",
        temperatureUnit: options2.temperatureUnit || "celsius",
        elapsedRecordField: options2.elapsedRecordField || false,
        pressureUnit: options2.pressureUnit || "bar",
        mode: options2.mode || "list",
        includeRawDeveloperFields: (_b = options2.includeRawDeveloperFields) !== null && _b !== void 0 ? _b : false,
        includeRawMessages: (_c = options2.includeRawMessages) !== null && _c !== void 0 ? _c : false,
        includeUnmappedMessages: (_d = options2.includeUnmappedMessages) !== null && _d !== void 0 ? _d : false,
        rawMessagesOnly: (_e = options2.rawMessagesOnly) !== null && _e !== void 0 ? _e : false
      };
    }
    /**
     * Decodes the first FIT file in a Buffer or ArrayBuffer. Buffer views respect
     * their byte offset and length. Pass decompressed FIT bytes.
     *
     * @returns Profile-named fields and the collections selected by the options.
     * @throws The promise rejects with a string for file-validation failures, or
     * an Error for decoder failures. Use parseFilesAsync for concatenated inputs.
     */
    parseAsync(content) {
      return new Promise((resolve, reject) => {
        this.parse(content, (error, data) => {
          if (error) {
            reject(error);
          } else if (data) {
            resolve(data);
          }
        });
      });
    }
    /**
     * Parses FIT files in input order with independent decoder state. Uses the
     * same force and strict policies as parseAsync; strict mode rejects trailing
     * bytes, while the default ignores a non-FIT suffix after parsed files.
     * Rejects with an Error when any file cannot be parsed.
     *
     * @returns One result per FIT file, in input order, without merging results.
     * @throws The promise rejects with an Error if any file fails. Partial results
     * are not returned. Record byteOffset diagnostics include preceding files.
     */
    parseFilesAsync(content) {
      return __awaiter(this, void 0, void 0, function* () {
        const blob = content instanceof ArrayBuffer ? new Uint8Array(content) : new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
        const results = [];
        let start = 0;
        do {
          const remaining = blob.length - start;
          const headerLength = blob[start];
          if (results.length > 0 && !this.options.strict && !hasFitHeader(blob, start)) {
            break;
          }
          if (remaining < 12) {
            throw new Error("File to small to be a FIT file");
          }
          if (headerLength !== 12 && headerLength !== 14) {
            throw new Error("Incorrect header size");
          }
          if (remaining < headerLength) {
            throw new Error("File to small to be a FIT file");
          }
          if (blob[start + 8] !== 46 || blob[start + 9] !== 70 || blob[start + 10] !== 73 || blob[start + 11] !== 84) {
            throw new Error("Missing '.FIT' in header");
          }
          const dataLength = new DataView(blob.buffer, blob.byteOffset + start, remaining).getUint32(4, true);
          const crcStart = start + headerLength + dataLength;
          let end = Math.min(crcStart + 2, blob.length);
          if (this.options.force && !this.options.strict) {
            if (hasFitHeader(blob, crcStart)) {
              end = crcStart;
            } else if (hasFitHeader(blob, crcStart + 1)) {
              end = crcStart + 1;
            }
          }
          try {
            results.push(yield new Promise((resolve, reject) => {
              this.parseFile(blob.slice(start, end).buffer, (error, data) => {
                if (error) {
                  reject(error);
                } else if (data) {
                  resolve(data);
                }
              });
            }));
          } catch (error) {
            if (error instanceof Error && "byteOffset" in error && typeof error.byteOffset === "number") {
              error.byteOffset += start;
            }
            throw error instanceof Error ? error : new Error(String(error));
          }
          start = end;
        } while (start < blob.length);
        return results;
      });
    }
    /**
     * Decodes the first FIT file with a synchronous callback. Success calls
     * callback(undefined, data); file-validation failure calls callback(message, undefined).
     *
     * @throws Decoder errors are thrown synchronously rather than passed to the
     * callback. Handle both channels, or use parseAsync for promise-based handling.
     */
    parse(content, callback) {
      this.parseFile(content, callback);
    }
    parseFile(content, callback) {
      var _a, _b, _c;
      const blob = content instanceof ArrayBuffer ? new Uint8Array(content) : new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
      const dataView = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
      if (blob.length < 12) {
        callback("File to small to be a FIT file", void 0);
        return;
      }
      const headerLength = blob[0];
      if (headerLength !== 14 && headerLength !== 12) {
        callback("Incorrect header size", void 0);
        return;
      }
      if (blob.length < headerLength) {
        callback("File to small to be a FIT file", void 0);
        return;
      }
      let fileTypeString = "";
      for (let i = 8; i < 12; i++) {
        fileTypeString += String.fromCharCode(blob[i]);
      }
      if (fileTypeString !== ".FIT") {
        callback("Missing '.FIT' in header", void 0);
        return;
      }
      if (headerLength === 14 && !this.options.force) {
        const crcHeader = blob[12] + (blob[13] << 8);
        const crcHeaderCalc = calculateCRC(blob, 0, 12);
        if (crcHeader !== 0 && crcHeader !== crcHeaderCalc) {
          callback("Header CRC mismatch", void 0);
          return;
        }
      }
      const protocolVersion = blob[1];
      const profileVersion = blob[2] + (blob[3] << 8);
      const dataLength = dataView.getUint32(4, true);
      const crcStart = dataLength + headerLength;
      if (crcStart > blob.length) {
        callback("File data exceeds input length", void 0);
        return;
      }
      if ((!this.options.force || this.options.strict) && crcStart + 2 > blob.length) {
        callback("File CRC missing", void 0);
        return;
      }
      if (this.options.strict && crcStart + 2 < blob.length) {
        callback("Unexpected bytes after FIT file", void 0);
        return;
      }
      if (!this.options.force) {
        const crcFile = blob[crcStart] + (blob[crcStart + 1] << 8);
        const crcFileCalc = calculateCRC(blob, 0, crcStart);
        if (crcFile !== crcFileCalc) {
          callback("File CRC mismatch", void 0);
          return;
        }
      }
      const fitObj = {
        profileVersion,
        protocolVersion
      };
      const messages = {};
      const batteries = [];
      let sessions = [];
      let laps = [];
      const records = [];
      const events = [];
      const hr_zone = [];
      const power_zone = [];
      const hrv = [];
      const device_infos = [];
      const applications = [];
      const fieldDescriptions = [];
      const dive_gases = [];
      const course_points = [];
      const sports = [];
      const monitors = [];
      const stress = [];
      const definitions = [];
      const file_ids = [];
      const monitor_info = [];
      const lengths = [];
      const tank_updates = [];
      const tank_summaries = [];
      const jumps = [];
      const sets = [];
      const splits = [];
      const split_summaries = [];
      const time_in_zone = [];
      const activity_metrics = [];
      const user_metrics = [];
      const rawDeveloperFields = this.options.includeRawDeveloperFields === true || Array.isArray(this.options.includeRawDeveloperFields) ? [] : void 0;
      const rawMessages = this.options.includeRawMessages === true || Array.isArray(this.options.includeRawMessages) ? [] : void 0;
      const unmappedMessages = this.options.includeUnmappedMessages ? [] : void 0;
      const messageCountsByGlobalNumber = /* @__PURE__ */ new Map();
      let loopIndex = headerLength;
      const messageTypes = [];
      const developerFields = [];
      const decoderState = {};
      const isModeCascade = this.options.mode === "cascade";
      const isCascadeNeeded = isModeCascade || this.options.mode === "both";
      let startDate;
      let lastStopTimestamp;
      let pausedTime = 0;
      while (loopIndex < crcStart) {
        const { globalMessageNumber, littleEndian, message, messageType, nextIndex, compressedTimestamp, rawFields: recordRawFields, rawDeveloperFields: recordRawDeveloperFields, unmappedFields: recordUnmappedFields, unmappedDeveloperFields: recordUnmappedDeveloperFields } = readRecord(blob, messageTypes, developerFields, loopIndex, this.options, startDate, pausedTime, dataView, decoderState, crcStart);
        if (this.options.strict && (!Number.isInteger(nextIndex) || nextIndex <= loopIndex || nextIndex > crcStart)) {
          throw new Error("Invalid FIT record bounds");
        }
        loopIndex = nextIndex;
        if (globalMessageNumber !== void 0) {
          const messageIndex = (_a = messageCountsByGlobalNumber.get(globalMessageNumber)) !== null && _a !== void 0 ? _a : 0;
          messageCountsByGlobalNumber.set(globalMessageNumber, messageIndex + 1);
          if (recordRawFields && littleEndian !== void 0) {
            rawMessages === null || rawMessages === void 0 ? void 0 : rawMessages.push(Object.assign(Object.assign({ global_message_number: globalMessageNumber, message_index: messageIndex, little_endian: littleEndian }, compressedTimestamp === void 0 ? {} : { compressed_timestamp: compressedTimestamp }), { fields: recordRawFields.map((field) => ({
              field_definition_number: field.fieldDefinitionNumber,
              base_type: field.baseType,
              raw_value: field.rawValue
            })), developer_fields: (recordRawDeveloperFields !== null && recordRawDeveloperFields !== void 0 ? recordRawDeveloperFields : []).map((field) => ({
              developer_data_index: field.developerDataIndex,
              field_definition_number: field.fieldDefinitionNumber,
              raw_value: field.rawValue
            })) }));
          }
          recordRawDeveloperFields === null || recordRawDeveloperFields === void 0 ? void 0 : recordRawDeveloperFields.forEach((field) => {
            rawDeveloperFields === null || rawDeveloperFields === void 0 ? void 0 : rawDeveloperFields.push({
              global_message_number: globalMessageNumber,
              message_index: messageIndex,
              developer_data_index: field.developerDataIndex,
              field_definition_number: field.fieldDefinitionNumber,
              raw_value: field.rawValue
            });
          });
          if (littleEndian !== void 0 && ((recordUnmappedFields === null || recordUnmappedFields === void 0 ? void 0 : recordUnmappedFields.length) || (recordUnmappedDeveloperFields === null || recordUnmappedDeveloperFields === void 0 ? void 0 : recordUnmappedDeveloperFields.length))) {
            unmappedMessages === null || unmappedMessages === void 0 ? void 0 : unmappedMessages.push(Object.assign(Object.assign({ global_message_number: globalMessageNumber, message_index: messageIndex, little_endian: littleEndian }, compressedTimestamp === void 0 ? {} : { compressed_timestamp: compressedTimestamp }), { fields: (recordUnmappedFields !== null && recordUnmappedFields !== void 0 ? recordUnmappedFields : []).map((field) => ({
              field_definition_number: field.fieldDefinitionNumber,
              base_type: field.baseType,
              raw_value: field.rawValue
            })), developer_fields: (recordUnmappedDeveloperFields !== null && recordUnmappedDeveloperFields !== void 0 ? recordUnmappedDeveloperFields : []).map((field) => ({
              developer_data_index: field.developerDataIndex,
              field_definition_number: field.fieldDefinitionNumber,
              raw_value: field.rawValue
            })) }));
          }
        }
        if (this.options.rawMessagesOnly) {
          continue;
        }
        if (messageType !== "" && messageType !== "definition" && message !== void 0) {
          ((_b = messages[messageType]) !== null && _b !== void 0 ? _b : messages[messageType] = []).push(message);
        }
        switch (messageType) {
          case "battery":
            batteries.push(message);
            break;
          case "lap":
            laps.push(message);
            break;
          case "session":
            sessions.push(message);
            break;
          case "event":
            if (message.event === "timer") {
              if (message.event_type === "stop_all") {
                lastStopTimestamp = message.timestamp;
              } else if (message.event_type === "start" && lastStopTimestamp) {
                pausedTime += (message.timestamp - lastStopTimestamp) / 1e3;
              }
            }
            events.push(message);
            break;
          case "length":
            lengths.push(message);
            break;
          case "hrv":
            hrv.push(message);
            break;
          case "hr_zone":
            hr_zone.push(message);
            break;
          case "power_zone":
            power_zone.push(message);
            break;
          case "record":
            if (!startDate) {
              startDate = message.timestamp;
              if (this.options.elapsedRecordField) {
                message.elapsed_time = 0;
                message.timer_time = 0;
              }
            }
            records.push(message);
            break;
          case "field_description":
            fieldDescriptions.push(message);
            break;
          case "device_info":
            device_infos.push(message);
            break;
          case "developer_data_id":
            applications.push(message);
            break;
          case "dive_gas":
            dive_gases.push(message);
            break;
          case "course_point":
            course_points.push(message);
            break;
          case "sport":
            sports.push(message);
            break;
          case "file_id":
            if (message) {
              file_ids.push(message);
            }
            break;
          case "definition":
            if (message) {
              definitions.push(message);
            }
            break;
          case "monitoring":
            monitors.push(message);
            break;
          case "monitoring_info":
            monitor_info.push(message);
            break;
          case "stress_level":
            stress.push(message);
            break;
          case "software":
            fitObj.software = message;
            break;
          case "tank_update":
            tank_updates.push(message);
            break;
          case "tank_summary":
            tank_summaries.push(message);
            break;
          case "jump":
            jumps.push(message);
            break;
          case "set":
            sets.push(message);
            break;
          case "split":
            splits.push(message);
            break;
          case "split_summary":
            split_summaries.push(message);
            break;
          case "time_in_zone":
            time_in_zone.push(message);
            break;
          case "activity_metrics":
            activity_metrics.push(message);
            break;
          case "user_metrics":
            user_metrics.push(message);
            break;
          default:
            if (messageType !== "") {
              fitObj[messageType] = message;
            }
            break;
        }
      }
      if (this.options.rawMessagesOnly) {
        if (rawDeveloperFields) {
          fitObj.raw_developer_fields = rawDeveloperFields;
        }
        if (rawMessages) {
          fitObj.raw_messages = rawMessages;
        }
        if (unmappedMessages && unmappedMessages.length > 0) {
          fitObj.unmapped_messages = unmappedMessages;
        }
        callback(void 0, fitObj);
        return;
      }
      fitObj.hr_zone = hr_zone;
      fitObj.power_zone = power_zone;
      fitObj.dive_gases = dive_gases;
      fitObj.course_points = course_points;
      fitObj.sports = sports;
      fitObj.monitors = monitors;
      fitObj.stress = stress;
      fitObj.file_ids = file_ids;
      fitObj.monitor_info = monitor_info;
      fitObj.definitions = definitions;
      fitObj.tank_updates = tank_updates;
      fitObj.tank_summaries = tank_summaries;
      fitObj.jumps = jumps;
      fitObj.splits = splits;
      fitObj.split_summaries = split_summaries;
      fitObj.time_in_zone = time_in_zone;
      fitObj.activity_metrics = activity_metrics;
      fitObj.user_metrics = user_metrics;
      fitObj.batteries = batteries;
      fitObj.messages = messages;
      if (rawDeveloperFields) {
        fitObj.raw_developer_fields = rawDeveloperFields;
      }
      if (rawMessages) {
        fitObj.raw_messages = rawMessages;
      }
      if (unmappedMessages && unmappedMessages.length > 0) {
        fitObj.unmapped_messages = unmappedMessages;
      }
      if (isCascadeNeeded) {
        laps = mapDataIntoLap(laps, "records", records);
        laps = mapDataIntoLap(laps, "lengths", lengths);
        sessions = mapDataIntoSession(sessions, laps);
        fitObj.activity = Object.assign(Object.assign({}, (_c = fitObj.activity) !== null && _c !== void 0 ? _c : {}), {
          // ugly but we assume the activity was parsed correctly with all other members correctly
          sessions,
          events,
          hrv,
          device_infos,
          developer_data_ids: applications,
          field_descriptions: fieldDescriptions,
          sports,
          sets,
          splits,
          split_summaries
        });
      }
      if (!isModeCascade) {
        fitObj.sessions = sessions;
        fitObj.laps = laps;
        fitObj.lengths = lengths;
        fitObj.records = records;
        fitObj.events = events;
        fitObj.device_infos = device_infos;
        fitObj.developer_data_ids = applications;
        fitObj.field_descriptions = fieldDescriptions;
        fitObj.hrv = hrv;
        fitObj.sets = sets;
      }
      callback(void 0, fitObj);
    }
  };

  // dist/ride-activity-store.mjs
  var RIDE_ACTIVITY_SCHEMA_VERSION = 1;
  var DATABASE_NAME = "powderline.rideActivity";
  var DATABASE_VERSION = 3;
  var STORE_NAME = "activities";
  var EDIT_STORE = "activityEdits";
  var RIDE_ACTIVITY_EDIT_SCHEMA_VERSION = 1;
  var RIDE_EDIT_LIMITS = Object.freeze({ title: 80, memo: 2e3, photoBytes: 500 * 1024, photoLongSide: 1920 });
  var FORMATS = /* @__PURE__ */ new Set(["RIDE_ON", "FIT", "TCX", "GPX", "GARMIN"]);
  var SEGMENT_TYPES = /* @__PURE__ */ new Set(["LIFT", "RUN", "STOP", "ASCENT", "UNKNOWN"]);
  var WINTER_ACTIVITY = /SKI|SNOW|WINTER/i;
  function rideSportKind(activity) {
    const type = activity?.source?.activityType;
    return typeof type === "string" && type.trim() && !WINTER_ACTIVITY.test(type) ? "general" : "winter";
  }
  function requiredText(value, field) {
    if (typeof value !== "string" || !value.trim()) throw new TypeError(`${field} is required`);
    return value.trim();
  }
  function optionalText(value) {
    return value == null || value === "" ? null : String(value);
  }
  function numberOrNull(value, field, { min = -Infinity, max = Infinity } = {}) {
    if (value == null || value === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) throw new TypeError(`${field} is invalid`);
    return number;
  }
  function isoOrNull(value, field) {
    if (value == null || value === "") return null;
    const time = new Date(value);
    if (Number.isNaN(time.getTime())) throw new TypeError(`${field} is invalid`);
    return time.toISOString();
  }
  function indexOrNull(value, field) {
    if (value == null) return null;
    if (!Number.isInteger(value) || value < 0) throw new TypeError(`${field} is invalid`);
    return value;
  }
  var GARMIN_STAT_FIELDS = [
    "durationS",
    "movingDurationS",
    "distanceM",
    "calories",
    "avgHeartRateBpm",
    "maxHeartRateBpm",
    "avgSpeedMps",
    "maxSpeedMps",
    "ascentM",
    "descentM"
  ];
  function garminStatValues(input) {
    const out = {};
    for (const field of GARMIN_STAT_FIELDS) {
      const value = Number(input?.[field]);
      if (input?.[field] != null && input[field] !== "" && Number.isFinite(value) && value >= 0 && value < 1e9) out[field] = value;
    }
    return out;
  }
  function normalizeGarminStats(input) {
    if (!input || typeof input !== "object") return null;
    const stats2 = garminStatValues(input);
    const laps = Array.isArray(input.laps) ? input.laps.slice(0, 500).map((lap) => ({
      startTime: (() => {
        try {
          return isoOrNull(lap?.startTime, "lap.startTime");
        } catch {
          return null;
        }
      })(),
      ...garminStatValues(lap)
    })).filter((lap) => Object.keys(lap).length > 1 || lap.startTime) : [];
    const sources = Array.isArray(input.sources) ? input.sources.filter((source) => ["summary", "fit"].includes(source)) : [];
    if (!Object.keys(stats2).length && !laps.length) return null;
    return {
      ...stats2,
      ...laps.length ? { laps } : {},
      sources: [...new Set(sources)],
      ...optionalText(input.deviceName) ? { deviceName: optionalText(input.deviceName).slice(0, 80) } : {}
    };
  }
  function normalizePoint(point, index) {
    if (!point || typeof point !== "object") throw new TypeError("point is invalid");
    const lat = numberOrNull(point.lat, "point.lat", { min: -90, max: 90 });
    const lng = numberOrNull(point.lng, "point.lng", { min: -180, max: 180 });
    if (lat === null || lng === null) throw new TypeError("point coordinates are required");
    return {
      sourceIndex: indexOrNull(point.sourceIndex ?? index, "point.sourceIndex"),
      sourceSegmentIndex: indexOrNull(point.sourceSegmentIndex, "point.sourceSegmentIndex"),
      time: isoOrNull(point.time, "point.time"),
      lat,
      lng,
      elevationM: numberOrNull(point.elevationM, "point.elevationM"),
      accuracyM: numberOrNull(point.accuracyM, "point.accuracyM", { min: 0 }),
      speedMps: numberOrNull(point.speedMps, "point.speedMps", { min: 0 }),
      heartRateBpm: numberOrNull(point.heartRateBpm, "point.heartRateBpm", { min: 0 }),
      distanceM: numberOrNull(point.distanceM, "point.distanceM", { min: 0 })
    };
  }
  function normalizeTrack(track, trackIndex) {
    if (!track || !Array.isArray(track.points)) throw new TypeError("track.points must be an array");
    const points = track.points.map(normalizePoint);
    const breaks = (track.breaks ?? []).map((entry) => {
      const afterPointIndex = indexOrNull(entry?.afterPointIndex, "break.afterPointIndex");
      if (afterPointIndex === null || afterPointIndex >= points.length) throw new TypeError("break.afterPointIndex is invalid");
      return {
        afterPointIndex,
        kind: requiredText(entry.kind, "break.kind"),
        time: isoOrNull(entry.time, "break.time")
      };
    });
    return { sourceTrackIndex: indexOrNull(track.sourceTrackIndex ?? trackIndex, "track.sourceTrackIndex"), points, breaks };
  }
  function normalizeRideActivity(input) {
    if (!input || typeof input !== "object") throw new TypeError("RideActivity is required");
    if (input.schemaVersion !== RIDE_ACTIVITY_SCHEMA_VERSION) throw new TypeError("Unsupported RideActivity schemaVersion");
    const format = requiredText(input.source?.format, "source.format").toUpperCase();
    if (!FORMATS.has(format)) throw new TypeError("Unsupported source format");
    const tracks = (input.tracks ?? []).map(normalizeTrack);
    const garmin2 = optionalText(input.source?.provider) === "garmin";
    if (!garmin2 && (!tracks.length || !tracks.some((track) => track.points.length))) throw new TypeError("At least one point is required");
    const fingerprint = requiredText(input.source?.fingerprint, "source.fingerprint");
    const segments = (input.segments ?? []).map((segment) => {
      if (!SEGMENT_TYPES.has(segment?.type)) throw new TypeError("Unsupported segment type");
      return {
        type: segment.type,
        trackIndex: indexOrNull(segment.trackIndex, "segment.trackIndex"),
        startPoint: indexOrNull(segment.startPoint, "segment.startPoint"),
        endPoint: indexOrNull(segment.endPoint, "segment.endPoint"),
        confidence: numberOrNull(segment.confidence, "segment.confidence", { min: 0, max: 1 }),
        method: optionalText(segment.method),
        liftId: optionalText(segment.liftId)
        // which registered lift a LIFT segment rode (recorded or estimated); null otherwise
      };
    });
    const pointCount2 = tracks.reduce((sum, track) => sum + track.points.length, 0);
    const timedCount = tracks.reduce((sum, track) => sum + track.points.filter((point) => point.time !== null).length, 0);
    return {
      schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
      id: requiredText(input.id, "id"),
      ownerId: optionalText(input.ownerId),
      name: requiredText(input.name, "name"),
      source: {
        format,
        fingerprint,
        fileName: optionalText(input.source.fileName),
        // Garmin automatic import keeps the original activity type and name (absent for other sources)
        ...optionalText(input.source.provider) ? { provider: optionalText(input.source.provider) } : {},
        ...optionalText(input.source.activityType) ? { activityType: optionalText(input.source.activityType) } : {},
        ...optionalText(input.source.activityName) ? { activityName: optionalText(input.source.activityName) } : {},
        ...optionalText(input.source.activityKey) ? { activityKey: optionalText(input.source.activityKey) } : {},
        ...optionalText(input.source.fileFingerprint) ? { fileFingerprint: optionalText(input.source.fileFingerprint) } : {}
      },
      importedAt: isoOrNull(input.importedAt, "importedAt") ?? (/* @__PURE__ */ new Date()).toISOString(),
      startedAt: isoOrNull(input.startedAt, "startedAt"),
      endedAt: isoOrNull(input.endedAt, "endedAt"),
      timezone: optionalText(input.timezone),
      regionId: optionalText(input.regionId),
      linkedRouteId: optionalText(input.linkedRouteId),
      tracks,
      segments,
      analysisState: pointCount2 === 0 && garmin2 ? "NO_GPS" : pointCount2 < 2 ? "INSUFFICIENT_POINTS" : timedCount !== pointCount2 ? "MISSING_TIME" : "READY",
      summary: input.summary ?? null,
      ...normalizeGarminStats(input.garminStats) ? { garminStats: normalizeGarminStats(input.garminStats) } : {}
    };
  }
  async function fingerprintFile(format, file, cryptoApi = globalThis.crypto) {
    const normalizedFormat = requiredText(format, "format").toUpperCase();
    if (!FORMATS.has(normalizedFormat) || normalizedFormat === "RIDE_ON") throw new TypeError("Unsupported file format");
    if (!file || typeof file.arrayBuffer !== "function") throw new TypeError("A file or Blob is required");
    if (!cryptoApi?.subtle?.digest) throw new Error("Web Crypto is unavailable");
    const hash = await cryptoApi.subtle.digest("SHA-256", await file.arrayBuffer());
    return `${normalizedFormat}:${Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  }
  function rideOnFingerprint(recordingId) {
    return `RIDE_ON:${requiredText(recordingId, "recordingId")}`;
  }
  function openRideActivityDatabase(indexedDb = globalThis.indexedDB) {
    if (!indexedDb?.open) return Promise.reject(new Error("IndexedDB is unavailable"));
    return new Promise((resolve, reject) => {
      const request = indexedDb.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        const store = db.objectStoreNames.contains(STORE_NAME) ? request.transaction.objectStore(STORE_NAME) : db.createObjectStore(STORE_NAME, { keyPath: "id" });
        if (!store.indexNames.contains("startedAt")) store.createIndex("startedAt", "startedAt");
        if (store.indexNames.contains("sourceFingerprint") && store.index("sourceFingerprint").unique) store.deleteIndex("sourceFingerprint");
        if (!store.indexNames.contains("sourceFingerprint")) store.createIndex("sourceFingerprint", "source.fingerprint", { unique: false });
        if (!store.indexNames.contains("ownerFingerprint")) store.createIndex("ownerFingerprint", ["ownerId", "source.fingerprint"], { unique: true });
        if (!store.indexNames.contains("ownerId")) store.createIndex("ownerId", "ownerId");
        if (!db.objectStoreNames.contains(EDIT_STORE)) db.createObjectStore(EDIT_STORE, { keyPath: "activityId" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("IndexedDB upgrade is blocked by another tab"));
    });
  }
  async function runTransaction(indexedDb, mode, operation) {
    const db = await openRideActivityDatabase(indexedDb);
    return new Promise((resolve, reject) => {
      let result;
      let tx;
      try {
        tx = db.transaction(STORE_NAME, mode);
        const request = operation(tx.objectStore(STORE_NAME));
        request.onsuccess = () => {
          result = request.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || request.error || new Error("IndexedDB transaction aborted"));
        };
      } catch (error) {
        db.close();
        reject(error);
      }
    });
  }
  function getRideActivity(id, indexedDb = globalThis.indexedDB) {
    return runTransaction(indexedDb, "readonly", (store) => store.get(id));
  }
  async function getOwnedRideActivity(id, ownerId, indexedDb = globalThis.indexedDB) {
    if (!id || !ownerId) return null;
    const activity = await getRideActivity(id, indexedDb);
    return activity && activity.ownerId === ownerId ? activity : null;
  }
  function getRideActivityByFingerprint(fingerprint, ownerId, indexedDb = globalThis.indexedDB) {
    if (!ownerId || !fingerprint) return Promise.resolve(void 0);
    return runTransaction(indexedDb, "readonly", (store) => store.index("ownerFingerprint").get([ownerId, fingerprint]));
  }
  var closedOwners = /* @__PURE__ */ new Set();
  function closeRideActivityOwner(ownerId) {
    if (ownerId) closedOwners.add(ownerId);
  }
  function requireOwner(activity) {
    if (!activity.ownerId) throw Object.assign(new TypeError("RideActivity ownerId is required"), { name: "OwnerRequiredError" });
    if (closedOwners.has(activity.ownerId)) throw Object.assign(new Error("This account was deleted on this device"), { name: "OwnerClosedError" });
  }
  async function saveRideActivity(input, indexedDb = globalThis.indexedDB) {
    const activity = normalizeRideActivity(input);
    requireOwner(activity);
    const existing = await getRideActivityByFingerprint(activity.source.fingerprint, activity.ownerId, indexedDb);
    if (existing) return { status: "duplicate", activity: existing };
    try {
      await runTransaction(indexedDb, "readwrite", (store) => store.add(activity));
      return { status: "saved", activity };
    } catch (error) {
      if (error?.name !== "ConstraintError") throw error;
      const duplicate = await getRideActivityByFingerprint(activity.source.fingerprint, activity.ownerId, indexedDb);
      if (duplicate) return { status: "duplicate", activity: duplicate };
      throw error;
    }
  }
  async function upsertGarminActivity(input, indexedDb = globalThis.indexedDB) {
    const incoming = normalizeRideActivity(input);
    requireOwner(incoming);
    const existing = await getRideActivityByFingerprint(incoming.source.fingerprint, incoming.ownerId, indexedDb);
    if (!existing) {
      const saved = await saveRideActivity(incoming, indexedDb);
      return { status: saved.status === "saved" ? "created" : "unchanged", activity: saved.activity };
    }
    const addsRoute = incoming.tracks.some((track) => track.points.length) && !existing.tracks.some((track) => track.points.length);
    const keepExisting = existing.garminStats?.sources?.includes("fit") && !incoming.garminStats?.sources?.includes("fit");
    const [low, high] = keepExisting ? [incoming.garminStats, existing.garminStats] : [existing.garminStats, incoming.garminStats];
    const stats2 = existing.garminStats || incoming.garminStats ? {
      ...low || {},
      ...high || {},
      laps: incoming.garminStats?.laps?.length ? incoming.garminStats.laps : existing.garminStats?.laps || [],
      sources: [.../* @__PURE__ */ new Set([...existing.garminStats?.sources || [], ...incoming.garminStats?.sources || []])]
    } : null;
    const merged = normalizeRideActivity({
      ...existing,
      ownerId: existing.ownerId,
      // the same account's record (found by [ownerId, fingerprint])
      name: existing.name,
      // a summary (format GARMIN) never replaces the file format of a record that already has its file
      source: {
        ...existing.source,
        ...incoming.source,
        fingerprint: existing.source.fingerprint,
        format: incoming.source.format === "GARMIN" ? existing.source.format : incoming.source.format
      },
      startedAt: existing.startedAt ?? incoming.startedAt,
      endedAt: addsRoute ? incoming.endedAt ?? existing.endedAt : existing.endedAt ?? incoming.endedAt,
      tracks: addsRoute ? incoming.tracks : existing.tracks,
      segments: addsRoute ? [] : existing.segments,
      summary: addsRoute ? null : existing.summary,
      garminStats: stats2
    });
    if (JSON.stringify(merged) === JSON.stringify(existing)) return { status: "unchanged", activity: existing };
    await runTransaction(indexedDb, "readwrite", (store) => store.put(merged));
    return { status: "updated", activity: merged };
  }
  function listRideActivities(ownerId, indexedDb = globalThis.indexedDB) {
    if (!ownerId || typeof ownerId !== "string") return Promise.resolve([]);
    return runTransaction(indexedDb, "readonly", (store) => store.index("ownerId").getAll(ownerId)).then((activities) => activities.sort((a, b) => (b.startedAt ?? b.importedAt).localeCompare(a.startedAt ?? a.importedAt)));
  }
  function listUnownedGarminActivities(indexedDb = globalThis.indexedDB) {
    return runTransaction(indexedDb, "readonly", (store) => store.getAll()).then((all) => all.filter((a) => !a.ownerId && a.source?.provider === "garmin" && a.source?.activityKey).map((a) => ({ id: a.id, activityKey: a.source.activityKey })));
  }
  async function claimRideActivities(ids, ownerId, indexedDb = globalThis.indexedDB) {
    if (!ownerId || closedOwners.has(ownerId) || !Array.isArray(ids) || !ids.length) return { claimed: 0 };
    const db = await openRideActivityDatabase(indexedDb);
    return new Promise((resolve, reject) => {
      let claimed = 0;
      const tx = db.transaction([STORE_NAME, EDIT_STORE], "readwrite");
      const activities = tx.objectStore(STORE_NAME), edits = tx.objectStore(EDIT_STORE);
      for (const id of new Set(ids)) {
        const request = activities.get(id);
        request.onsuccess = () => {
          const activity = request.result;
          if (!activity || activity.ownerId) return;
          const taken = activities.index("ownerFingerprint").getKey([ownerId, activity.source.fingerprint]);
          taken.onsuccess = () => {
            if (taken.result !== void 0) return;
            activities.put({ ...activity, ownerId });
            claimed += 1;
            const edit = edits.get(id);
            edit.onsuccess = () => {
              if (edit.result && edit.result.ownerId == null) edits.put({ ...edit.result, ownerId });
            };
          };
        };
      }
      tx.oncomplete = () => {
        db.close();
        resolve({ claimed });
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error || new Error("IndexedDB transaction aborted"));
      };
    });
  }
  async function deleteOwnerRideActivities(ownerId, indexedDb = globalThis.indexedDB) {
    if (!ownerId) return { deleted: 0 };
    closedOwners.add(ownerId);
    const db = await openRideActivityDatabase(indexedDb);
    return new Promise((resolve, reject) => {
      let deleted = 0;
      const tx = db.transaction([STORE_NAME, EDIT_STORE], "readwrite");
      const activities = tx.objectStore(STORE_NAME), edits = tx.objectStore(EDIT_STORE);
      const keys = activities.index("ownerId").getAllKeys(ownerId);
      keys.onsuccess = () => {
        for (const id of keys.result || []) {
          activities.delete(id);
          edits.delete(id);
          deleted += 1;
        }
        const all = edits.getAll();
        all.onsuccess = () => {
          for (const edit of all.result || []) if (edit.ownerId === ownerId) edits.delete(edit.activityId);
        };
      };
      tx.oncomplete = () => {
        db.close();
        resolve({ deleted });
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error || new Error("IndexedDB transaction aborted"));
      };
    });
  }
  function countOwnerRideActivities(ownerId, indexedDb = globalThis.indexedDB) {
    if (!ownerId) return Promise.resolve(0);
    return runTransaction(indexedDb, "readonly", (store) => store.index("ownerId").count(ownerId));
  }
  async function deleteRideActivity(id, indexedDb = globalThis.indexedDB) {
    const db = await openRideActivityDatabase(indexedDb);
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_NAME, EDIT_STORE], "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.objectStore(EDIT_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve(void 0);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error || new Error("IndexedDB transaction aborted"));
      };
    });
  }
  function canEditRideActivity(activity, userId2) {
    return Boolean(activity && userId2 && activity.ownerId && activity.ownerId === userId2);
  }
  var ownerKey = (activity) => activity?.ownerId ? activity.ownerId : null;
  function rideEditVisible(activity, edit, userId2) {
    return Boolean(edit && activity && edit.activityId === activity.id && (edit.ownerId ?? null) === ownerKey(activity) && canEditRideActivity(activity, userId2));
  }
  var isBlob = (value) => typeof Blob !== "undefined" && value instanceof Blob;
  function normalizePhoto(photo) {
    if (photo == null) return null;
    if (!isBlob(photo.blob) || !isBlob(photo.thumb)) throw new TypeError("photo.blob and photo.thumb must be Blobs");
    if (photo.blob.size > RIDE_EDIT_LIMITS.photoBytes) throw new TypeError("photo is larger than 500 KB");
    const width = numberOrNull(photo.width, "photo.width", { min: 1, max: RIDE_EDIT_LIMITS.photoLongSide });
    const height = numberOrNull(photo.height, "photo.height", { min: 1, max: RIDE_EDIT_LIMITS.photoLongSide });
    return { blob: photo.blob, thumb: photo.thumb, type: optionalText(photo.type) || photo.blob.type || "image/jpeg", width, height, bytes: photo.blob.size };
  }
  var clip = (value, max) => {
    const text = typeof value === "string" ? value.trim() : "";
    return text ? text.slice(0, max) : null;
  };
  function normalizeRideActivityEdit(activity, input) {
    return {
      schemaVersion: RIDE_ACTIVITY_EDIT_SCHEMA_VERSION,
      activityId: requiredText(activity?.id, "activity.id"),
      ownerId: ownerKey(activity),
      title: clip(input?.title, RIDE_EDIT_LIMITS.title),
      memo: clip(typeof input?.memo === "string" ? input.memo.replace(/\r\n?/g, "\n") : null, RIDE_EDIT_LIMITS.memo),
      photo: normalizePhoto(input?.photo),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  async function editTransaction(indexedDb, mode, operation) {
    const db = await openRideActivityDatabase(indexedDb);
    return new Promise((resolve, reject) => {
      let result;
      const tx = db.transaction([STORE_NAME, EDIT_STORE], mode);
      try {
        operation(tx.objectStore(STORE_NAME), tx.objectStore(EDIT_STORE), (value) => {
          result = value;
        }, (error) => {
          tx.abort();
          reject(error);
        });
      } catch (error) {
        tx.abort();
        db.close();
        reject(error);
        return;
      }
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error || new Error("IndexedDB transaction aborted"));
      };
    });
  }
  function listRideActivityEdits({ userId: userId2 = null } = {}, indexedDb = globalThis.indexedDB) {
    return editTransaction(indexedDb, "readonly", (activities, edits, done) => {
      const all = activities.getAll(), list = edits.getAll();
      list.onsuccess = () => {
        const byId = new Map((all.result || []).map((a) => [a.id, a]));
        done(new Map((list.result || []).filter((e) => rideEditVisible(byId.get(e.activityId), e, userId2)).map((e) => [e.activityId, e])));
      };
    });
  }
  function saveRideActivityEdit(activityId, input, { userId: userId2 = null } = {}, indexedDb = globalThis.indexedDB) {
    return editTransaction(indexedDb, "readwrite", (activities, edits, done, fail) => {
      const request = activities.get(activityId);
      request.onsuccess = () => {
        const activity = request.result;
        if (!activity) {
          fail(new Error("RideActivity not found"));
          return;
        }
        if (!canEditRideActivity(activity, userId2)) {
          fail(Object.assign(new Error("This record belongs to another account"), { name: "NotAllowedError" }));
          return;
        }
        let edit;
        try {
          edit = normalizeRideActivityEdit(activity, input);
        } catch (error) {
          fail(error);
          return;
        }
        if (!edit.title && !edit.memo && !edit.photo) {
          edits.delete(activityId);
          done(null);
          return;
        }
        edits.put(edit);
        done(edit);
      };
    });
  }

  // dist/ride-activity-import.mjs
  var MAX_FILE_BYTES = 100 * 1024 * 1024;
  var MAX_POINTS = 25e4;
  var SUPPORTED = /* @__PURE__ */ new Set(["FIT", "TCX", "GPX"]);
  var RideImportError = class extends Error {
    constructor(code, message, cause) {
      super(message, { cause });
      this.name = "RideImportError";
      this.code = code;
    }
  };
  var localName = (node) => node?.localName || node?.nodeName?.split(":").at(-1);
  var children = (node, name) => Array.from(node?.childNodes || []).filter((child2) => child2.nodeType === 1 && localName(child2) === name);
  var child = (node, name) => children(node, name)[0] || null;
  var descendants = (node, name) => Array.from(node?.getElementsByTagName("*") || []).filter((item) => localName(item) === name);
  var firstText = (node, name) => child(node, name)?.textContent?.trim() || null;
  var nestedText = (node, names) => names.reduce((current, name) => current && child(current, name), node)?.textContent?.trim() || null;
  var metric = (value) => value == null || value === "" ? null : Number(value);
  var extensionMetric = (node, names) => {
    const wanted2 = new Set(names.map((name) => name.toLowerCase()));
    const field = Array.from(node?.getElementsByTagName("*") || []).find((item) => wanted2.has(localName(item)?.toLowerCase()));
    return metric(field?.textContent?.trim());
  };
  function xmlDocument(text, expectedRoot, DOMParserCtor) {
    if (!DOMParserCtor) throw new RideImportError("UNAVAILABLE", "XML parser is unavailable");
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new RideImportError("INVALID_XML", "XML entities and DTDs are unsupported");
    const errors = [];
    let document2;
    try {
      document2 = new DOMParserCtor({ onError: (level, message) => {
        if (level !== "warning") errors.push(message);
      } }).parseFromString(text, "application/xml");
    } catch (error) {
      throw new RideImportError("INVALID_XML", `Invalid ${expectedRoot} XML`, error);
    }
    if (errors.length || !document2?.documentElement || localName(document2.documentElement) !== expectedRoot || descendants(document2, "parsererror").length) {
      throw new RideImportError("INVALID_XML", `Invalid ${expectedRoot} XML`);
    }
    return document2.documentElement;
  }
  function validPoint(point) {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng) || Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) {
      throw new RideImportError("INVALID_POINT", "The file contains an invalid GPS coordinate");
    }
    return point;
  }
  function addBoundary(track, kind, time = null) {
    if (track.points.length) track.breaks.push({ afterPointIndex: track.points.length - 1, kind, time });
  }
  function parseGpx(text, DOMParserCtor = globalThis.DOMParser) {
    const root = xmlDocument(text, "gpx", DOMParserCtor);
    const tracks = [];
    let total = 0;
    for (const [trackIndex, trk] of children(root, "trk").entries()) {
      const track = { sourceTrackIndex: trackIndex, points: [], breaks: [] };
      for (const [segmentIndex, segment] of children(trk, "trkseg").entries()) {
        const segmentPoints = children(segment, "trkpt");
        if (segmentIndex && segmentPoints.length) addBoundary(track, "TRACK_SEGMENT");
        for (const pointNode of segmentPoints) {
          if (++total > MAX_POINTS) throw new RideImportError("TOO_MANY_POINTS", "Track contains too many points");
          const extensions = child(pointNode, "extensions");
          track.points.push(validPoint({
            sourceIndex: track.points.length,
            sourceSegmentIndex: segmentIndex,
            lat: metric(pointNode.getAttribute("lat")),
            lng: metric(pointNode.getAttribute("lon")),
            time: firstText(pointNode, "time"),
            elevationM: metric(firstText(pointNode, "ele")),
            speedMps: metric(firstText(pointNode, "speed")) ?? extensionMetric(extensions, ["speed"]),
            heartRateBpm: extensionMetric(extensions, ["hr", "heartrate", "HeartRateBpm"])
          }));
        }
      }
      if (track.points.length) tracks.push(track);
    }
    if (!tracks.length) {
      const planned = children(root, "rte").some((route) => children(route, "rtept").length);
      throw new RideImportError("NO_TRACK", planned ? "GPX contains only a planned route, not a recorded track" : "GPX has no track points");
    }
    return { name: firstText(children(root, "trk")[0], "name") || nestedText(root, ["metadata", "name"]), tracks };
  }
  function parseTcx(text, DOMParserCtor = globalThis.DOMParser) {
    const root = xmlDocument(text, "TrainingCenterDatabase", DOMParserCtor);
    const activities = children(child(root, "Activities"), "Activity");
    const tracks = [];
    let total = 0;
    for (const [activityIndex, activity] of activities.entries()) {
      const track = { sourceTrackIndex: activityIndex, points: [], breaks: [] };
      let sourceSegmentIndex = 0;
      for (const [lapIndex, lap] of children(activity, "Lap").entries()) {
        if (lapIndex) addBoundary(track, "LAP", lap.getAttribute("StartTime"));
        for (const [partIndex, part] of children(lap, "Track").entries()) {
          if (partIndex) addBoundary(track, "TRACK_SEGMENT");
          const segmentIndex = sourceSegmentIndex++;
          for (const node of children(part, "Trackpoint")) {
            const position = child(node, "Position");
            if (!position) continue;
            if (++total > MAX_POINTS) throw new RideImportError("TOO_MANY_POINTS", "Track contains too many points");
            const extension = child(node, "Extensions");
            track.points.push(validPoint({
              sourceIndex: track.points.length,
              sourceSegmentIndex: segmentIndex,
              lat: metric(firstText(position, "LatitudeDegrees")),
              lng: metric(firstText(position, "LongitudeDegrees")),
              time: firstText(node, "Time"),
              elevationM: metric(firstText(node, "AltitudeMeters")),
              speedMps: extensionMetric(extension, ["Speed"]),
              heartRateBpm: metric(nestedText(node, ["HeartRateBpm", "Value"])),
              distanceM: metric(firstText(node, "DistanceMeters"))
            }));
          }
        }
      }
      if (track.points.length) tracks.push(track);
    }
    if (!tracks.length) throw new RideImportError("NO_TRACK", "TCX has no GPS track points");
    return { name: firstText(activities[0], "Id"), tracks };
  }
  function fitStatValues(message) {
    const pick = (...keys) => {
      for (const key of keys) if (message?.[key] != null && Number.isFinite(Number(message[key]))) return Number(message[key]);
      return null;
    };
    const out = {
      durationS: pick("total_elapsed_time"),
      movingDurationS: pick("total_timer_time"),
      distanceM: pick("total_distance"),
      calories: pick("total_calories"),
      avgHeartRateBpm: pick("avg_heart_rate"),
      maxHeartRateBpm: pick("max_heart_rate"),
      avgSpeedMps: pick("enhanced_avg_speed", "avg_speed"),
      maxSpeedMps: pick("enhanced_max_speed", "max_speed"),
      ascentM: pick("total_ascent"),
      descentM: pick("total_descent")
    };
    return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== null));
  }
  function fitStats(parsed) {
    const session = (parsed.sessions || [])[0];
    const laps = (parsed.laps || []).map((lap) => ({ startTime: lap.start_time ?? null, ...fitStatValues(lap) })).filter((lap) => Object.keys(lap).length > 1);
    const stats2 = session ? fitStatValues(session) : {};
    if (!Object.keys(stats2).length && !laps.length) return null;
    return { ...stats2, laps, sources: ["fit"] };
  }
  async function parseFit(arrayBuffer, { allowNoGps = false } = {}) {
    let parsed;
    try {
      parsed = await new FitParser({ force: false, strict: true, mode: "list", speedUnit: "m/s", lengthUnit: "m" }).parseAsync(arrayBuffer);
    } catch (error) {
      throw new RideImportError("INVALID_FIT", "FIT file is damaged or invalid", error);
    }
    const records = parsed.records || [];
    const track = { sourceTrackIndex: 0, points: [], breaks: [] };
    for (const [recordIndex, record] of records.entries()) {
      if (record.position_lat == null || record.position_long == null) continue;
      if (track.points.length >= MAX_POINTS) throw new RideImportError("TOO_MANY_POINTS", "Track contains too many points");
      track.points.push(validPoint({
        sourceIndex: recordIndex,
        sourceSegmentIndex: null,
        lat: Number(record.position_lat),
        lng: Number(record.position_long),
        time: record.timestamp ?? null,
        elevationM: metric(record.enhanced_altitude ?? record.altitude),
        speedMps: metric(record.enhanced_speed ?? record.speed),
        heartRateBpm: metric(record.heart_rate ?? record["Heart Rate"]),
        distanceM: metric(record.distance)
      }));
    }
    const stats2 = fitStats(parsed);
    const sessionStart = (parsed.sessions || [])[0]?.start_time ?? null;
    if (!track.points.length) {
      if (allowNoGps) return { name: null, tracks: [], stats: stats2, startTime: sessionStart };
      throw new RideImportError("NO_TRACK", "FIT has no GPS track points");
    }
    const timedPoints = track.points.map((point, index) => ({ time: point.time ? new Date(point.time).getTime() : null, index }));
    for (const event of parsed.events || []) {
      if (event.event !== "timer" || !event.timestamp || event.event_type === "start") continue;
      const time = new Date(event.timestamp).getTime();
      const preceding = timedPoints.filter((point) => point.time !== null && point.time <= time).at(-1)?.index;
      if (preceding != null) addFitBoundary(track, preceding, `TIMER_${String(event.event_type).toUpperCase()}`, event.timestamp);
    }
    for (const lap of parsed.laps || []) {
      if (!lap.timestamp) continue;
      const time = new Date(lap.timestamp).getTime();
      const preceding = timedPoints.filter((point) => point.time !== null && point.time <= time).at(-1)?.index;
      if (preceding != null) addFitBoundary(track, preceding, "LAP", lap.timestamp);
    }
    return { name: null, tracks: [track], stats: stats2, startTime: sessionStart };
  }
  function addFitBoundary(track, afterPointIndex, kind, time) {
    if (!track.breaks.some((item) => item.afterPointIndex === afterPointIndex && item.kind === kind)) {
      track.breaks.push({ afterPointIndex, kind, time });
    }
  }
  function fileFormat(file) {
    const format = /\.([^.]+)$/.exec(file?.name || "")?.[1]?.toUpperCase();
    if (!SUPPORTED.has(format)) throw new RideImportError("UNSUPPORTED_FORMAT", "Choose a FIT, TCX or GPX file");
    return format;
  }
  async function convertRideFile(file, { DOMParserCtor = globalThis.DOMParser, cryptoApi = globalThis.crypto, idFactory = () => cryptoApi.randomUUID(), fingerprint = null, garmin: garmin2 = null } = {}) {
    const format = fileFormat(file);
    if (!file?.size || file.size > MAX_FILE_BYTES) throw new RideImportError("INVALID_SIZE", "File is empty or exceeds 100 MB");
    const sourceFingerprint = fingerprint ?? await fingerprintFile(format, file, cryptoApi);
    let parsed;
    try {
      if (format === "FIT") parsed = await parseFit(await file.arrayBuffer(), { allowNoGps: Boolean(garmin2) });
      else {
        const text = await file.text();
        parsed = format === "GPX" ? parseGpx(text, DOMParserCtor) : parseTcx(text, DOMParserCtor);
      }
      const points = parsed.tracks.flatMap((track) => track.points);
      const times = points.map((point) => point.time).filter(Boolean);
      if (garmin2) {
        return normalizeRideActivity({
          schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
          id: idFactory(),
          name: garmin2.activityName || parsed.name || file.name.replace(/\.[^.]+$/, ""),
          source: {
            format,
            fingerprint: `garmin:${garmin2.activityKey}`,
            fileName: file.name,
            provider: "garmin",
            activityKey: garmin2.activityKey,
            activityType: garmin2.activityType,
            activityName: garmin2.activityName,
            fileFingerprint: sourceFingerprint
          },
          startedAt: times[0] ?? parsed.startTime ?? garmin2.startTime ?? null,
          endedAt: times.at(-1) ?? null,
          tracks: parsed.tracks,
          segments: [],
          garminStats: parsed.stats || null
        });
      }
      return normalizeRideActivity({
        schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
        id: idFactory(),
        name: parsed.name || file.name.replace(/\.[^.]+$/, ""),
        source: { format, fingerprint: sourceFingerprint, fileName: file.name },
        startedAt: times[0] ?? null,
        endedAt: times.at(-1) ?? null,
        tracks: parsed.tracks,
        segments: []
      });
    } catch (error) {
      if (error instanceof RideImportError) throw error;
      throw new RideImportError("INVALID_FILE", `${format} file could not be read`, error);
    }
  }

  // src/ride-activity-photo.mjs
  var THUMB_LONG_SIDE = 320;
  var QUALITIES = [0.85, 0.72, 0.6, 0.5];
  var RidePhotoError = class extends Error {
    constructor(code, message) {
      super(message);
      this.name = "RidePhotoError";
      this.code = code;
    }
  };
  async function decode(file) {
    if (!file || !/^image\//.test(file.type || "")) throw new RidePhotoError("NOT_IMAGE", "\uC0AC\uC9C4 \uD30C\uC77C(JPG, PNG, WebP)\uB9CC \uCD94\uAC00\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.");
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      throw new RidePhotoError("DECODE", "\uC774 \uC0AC\uC9C4 \uD615\uC2DD\uC740 \uAE30\uAE30\uC5D0\uC11C \uC5F4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. JPG \uB610\uB294 PNG\uB85C \uB2E4\uC2DC \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");
    }
  }
  function canvasOf(w, h) {
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  async function encode(bitmap, w, h, quality) {
    const canvas = canvasOf(w, h);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0F1418";
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, w, h);
    if (canvas.convertToBlob) return canvas.convertToBlob({ type: "image/jpeg", quality });
    return new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new RidePhotoError("ENCODE", "\uC0AC\uC9C4\uC744 \uC555\uCD95\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.")), "image/jpeg", quality));
  }
  var fit = (w, h, longSide) => {
    const k = Math.min(1, longSide / Math.max(w, h));
    return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
  };
  async function compressRidePhoto(file, { maxBytes = RIDE_EDIT_LIMITS.photoBytes, longSide = RIDE_EDIT_LIMITS.photoLongSide } = {}) {
    const bitmap = await decode(file);
    try {
      let [w, h] = fit(bitmap.width, bitmap.height, longSide);
      let blob = null;
      for (let step = 0; step < 8 && !blob; step++) {
        for (const q of QUALITIES) {
          const out = await encode(bitmap, w, h, q);
          if (out.size <= maxBytes) {
            blob = out;
            break;
          }
        }
        if (!blob) [w, h] = [Math.max(1, Math.round(w * 0.82)), Math.max(1, Math.round(h * 0.82))];
      }
      if (!blob) throw new RidePhotoError("TOO_LARGE", "\uC0AC\uC9C4\uC744 500KB \uC774\uD558\uB85C \uC904\uC774\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.");
      const [tw, th] = fit(bitmap.width, bitmap.height, THUMB_LONG_SIDE);
      const thumb = await encode(bitmap, tw, th, 0.76);
      return { blob, thumb, type: "image/jpeg", width: w, height: h, bytes: blob.size, sourceBytes: file.size };
    } finally {
      bitmap.close?.();
    }
  }

  // dist/ride-activity-analysis.mjs
  var RIDE_ANALYSIS_VERSION = 6;
  var GPS_LIFT_METHOD = "lift_gps_estimate_v6";
  var RAD = Math.PI / 180;
  var EARTH_M = 6371e3;
  var MAX_GAP_MS = 12e4;
  var MAX_ACCURACY_M = 60;
  var MAX_SPEED_MPS = 45;
  var finite = (value) => value == null ? null : Number.isFinite(Number(value)) ? Number(value) : null;
  var meters = (a, b) => {
    const x = (b.lng - a.lng) * RAD * Math.cos((a.lat + b.lat) * RAD / 2);
    const y = (b.lat - a.lat) * RAD;
    return EARTH_M * Math.hypot(x, y);
  };
  var REGION_BOX_MARGIN_DEG = 5e-3;
  var REGION_CENTER_RADIUS_M = 4e4;
  function matchRegions(points, catalog = []) {
    const valid = points.filter((point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng));
    if (!valid.length || !catalog?.length) return [];
    const stride = Math.max(1, Math.ceil(valid.length / 2e3));
    const sample = valid.filter((_, index) => index % stride === 0);
    const scored = [];
    for (const region of catalog) {
      let count = 0;
      if (Array.isArray(region.bbox) && region.bbox.length === 4) {
        const [w, so, e, n] = region.bbox.map(Number);
        for (const q of sample) if (q.lng >= w - REGION_BOX_MARGIN_DEG && q.lng <= e + REGION_BOX_MARGIN_DEG && q.lat >= so - REGION_BOX_MARGIN_DEG && q.lat <= n + REGION_BOX_MARGIN_DEG) count++;
      } else if (Array.isArray(region.center)) {
        const center = { lng: Number(region.center[0]), lat: Number(region.center[1]) };
        for (const q of sample) if (meters(q, center) <= REGION_CENTER_RADIUS_M) count++;
      }
      if (count) scored.push({ region, count });
    }
    return scored.sort((a, b) => b.count - a.count).map((entry) => ({ ...entry.region, share: entry.count / sample.length }));
  }
  function distanceToLineSegment(point, segment) {
    const cos = Math.cos(point.lat * RAD);
    const scaleX = EARTH_M * RAD * cos;
    const scaleY = EARTH_M * RAD;
    const ax = (segment.a.lng - point.lng) * scaleX;
    const ay = (segment.a.lat - point.lat) * scaleY;
    const bx = (segment.b.lng - point.lng) * scaleX;
    const by = (segment.b.lat - point.lat) * scaleY;
    const vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(ax + t * vx, ay + t * vy);
  }
  function matchingLift(a, b, lifts) {
    const mid = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
    const motionX = (b.lng - a.lng) * Math.cos(mid.lat * RAD);
    const motionY = b.lat - a.lat;
    const motionLength = Math.hypot(motionX, motionY);
    if (!motionLength) return null;
    let winner = null;
    for (const lift of lifts) {
      let distanceA = Infinity, distanceB = Infinity, nearestMid = Infinity, alignment = 0;
      for (const segment of lift.segments) {
        if (mid.lat < segment.minLat - 1e-3 || mid.lat > segment.maxLat + 1e-3 || mid.lng < segment.minLng - 15e-4 || mid.lng > segment.maxLng + 15e-4) continue;
        distanceA = Math.min(distanceA, distanceToLineSegment(a, segment));
        distanceB = Math.min(distanceB, distanceToLineSegment(b, segment));
        const distanceMid = distanceToLineSegment(mid, segment);
        if (distanceMid < nearestMid) {
          nearestMid = distanceMid;
          const lineX = (segment.b.lng - segment.a.lng) * Math.cos(mid.lat * RAD);
          const lineY = segment.b.lat - segment.a.lat;
          alignment = Math.abs((motionX * lineX + motionY * lineY) / (motionLength * Math.hypot(lineX, lineY) || 1));
        }
      }
      if (distanceA <= 40 && distanceB <= 40 && alignment >= 0.72) {
        const distance = Math.max(distanceA, distanceB);
        if (!winner || distance < winner.distance) winner = { id: lift.id, distance, alignment };
      }
    }
    return winner;
  }
  function pointOutliers(points, boundaries) {
    const badPosition = /* @__PURE__ */ new Set(), badElevation = /* @__PURE__ */ new Set();
    for (let index = 1; index + 1 < points.length; index++) {
      if (boundaries.has(index - 1) || boundaries.has(index)) continue;
      const previous = points[index - 1], current = points[index], next = points[index + 1];
      const outer = meters(previous, next);
      if (outer < 30 && meters(previous, current) > 80 && meters(current, next) > 80) badPosition.add(index);
      const z0 = finite(previous.elevationM), z1 = finite(current.elevationM), z2 = finite(next.elevationM);
      if (z0 !== null && z1 !== null && z2 !== null && Math.abs(z0 - z2) < 8 && Math.abs(z1 - (z0 + z2) / 2) > 18) badElevation.add(index);
    }
    const last = points.length - 1;
    if (last > 0 && !boundaries.has(last - 1)) {
      const previous = points[last - 1], current = points[last];
      const before = finite(previous.elevationM), after = finite(current.elevationM);
      const durationMs = previous.time && current.time ? Date.parse(current.time) - Date.parse(previous.time) : null;
      if (before !== null && after !== null && durationMs > 0 && Math.abs(after - before) > Math.max(20, durationMs / 1e3 * 5)) badElevation.add(last);
    }
    return { badPosition, badElevation };
  }
  var FEATURE_HALF_WINDOW_MS = 15e3;
  var PEAK_HALF_WINDOW_MS = 5e3;
  var STATIONARY_MPS = 0.4;
  var LIFT_MIN_CLIMB_MPS = 0.15;
  var LIFT_MIN_MPS = 1.2;
  var LIFT_MAX_MPS = 13;
  var HIKE_MIN_CLIMB_MPS = 0.05;
  var HIKE_MAX_MPS = 1.8;
  var HIKE_STEEP_CLIMB_MPS = 0.1;
  var HIKE_STEEP_MIN_MPS = 0.15;
  var RUN_MIN_DROP_MPS = 0.15;
  var RUN_MIN_MPS = 1.2;
  var RUN_FAST_MPS = 4;
  var RUN_NO_ELEVATION_MPS = 4.5;
  var RUN_STEEP_DROP_MPS = 0.3;
  var RUN_FAST_MIN_DROP_MPS = 0.03;
  var LIFT_CORRIDOR_M = 80;
  var GPS_LIFT_MIN_MPS = HIKE_MAX_MPS;
  var GPS_LIFT_MAX_MPS = 6.5;
  var GPS_LIFT_POINT_MIN_GRADE = 0.08;
  var GPS_LIFT_MIN_GRADE = 0.15;
  var GPS_LIFT_MIN_STRAIGHTNESS = 0.92;
  var GPS_LIFT_MAX_GAP_MS = 3 * 6e4;
  var GPS_LIFT_STOPPED_MIN_GRADE = GPS_LIFT_MIN_GRADE / 2;
  var LIFT_RIDE_MAX_GAP_MS = 15 * 6e4;
  var ELEVATION_HYSTERESIS_M = 3;
  var isExplicitPause = (kind) => /^(RECORDING_PAUSE|TIMER_STOP)/.test(kind || "");
  function makeEdges(track, totals) {
    const points = track.points;
    const boundaries = new Set(track.breaks.map((entry) => entry.afterPointIndex));
    const pauseKinds = new Map(track.breaks.filter((entry) => isExplicitPause(entry.kind)).map((entry) => [entry.afterPointIndex, entry.kind]));
    const boundaryKinds = new Map(track.breaks.map((entry) => [entry.afterPointIndex, entry.kind]));
    const { badPosition, badElevation } = pointOutliers(points, boundaries);
    const edges = [];
    for (let index = 0; index + 1 < points.length; index++) {
      const a = points[index], b = points[index + 1];
      const paused = pauseKinds.has(index);
      const timeA = a.time == null ? null : Date.parse(a.time);
      const timeB = b.time == null ? null : Date.parse(b.time);
      const durationMs = timeA === null || timeB === null || timeB <= timeA ? null : timeB - timeA;
      if (durationMs === null) totals.completeTime = false;
      else totals.totalElapsedMs += durationMs;
      const distanceM = meters(a, b);
      const poorAccuracy = [a.accuracyM, b.accuracyM].some((value) => value !== null && value > MAX_ACCURACY_M);
      const gap = durationMs !== null && durationMs > MAX_GAP_MS;
      const invalid = paused || gap || badPosition.has(index) || badPosition.has(index + 1) || poorAccuracy || durationMs !== null && distanceM / (durationMs / 1e3) > MAX_SPEED_MPS || durationMs === null && distanceM > 2e3;
      const zA = badElevation.has(index) ? null : finite(a.elevationM);
      const zB = badElevation.has(index + 1) ? null : finite(b.elevationM);
      let elevationDelta = zA === null || zB === null ? null : zB - zA;
      if (elevationDelta !== null && durationMs !== null && Math.abs(elevationDelta) > Math.max(20, durationMs / 1e3 * 5)) elevationDelta = null;
      if (!invalid) {
        totals.hasDistance = true;
        if (elevationDelta !== null) totals.hasElevationChange = true;
      }
      edges.push({
        index,
        distanceM: invalid ? 0 : distanceM,
        durationMs,
        elevationDelta,
        invalid,
        // An interruption is not riding time: an explicit recorder pause, or a GPS gap (> MAX_GAP_MS without a pause marker).
        interruption: paused ? "PAUSE" : gap ? "GPS_GAP" : null,
        boundaryKind: pauseKinds.get(index) ?? boundaryKinds.get(index) ?? null
      });
    }
    let reference = null;
    for (const [index, point] of points.entries()) {
      const elevation = badElevation.has(index) ? null : finite(point.elevationM);
      if (elevation === null) continue;
      const edge = edges[index - 1];
      if (reference === null || edge && (edge.invalid || edge.elevationDelta === null)) {
        reference = elevation;
        continue;
      }
      const change = elevation - reference;
      if (change >= ELEVATION_HYSTERESIS_M) {
        totals.ascentM += change;
        reference = elevation;
      } else if (change <= -ELEVATION_HYSTERESIS_M) {
        totals.descentM -= change;
        reference = elevation;
      }
    }
    for (const [index, point] of points.entries()) {
      if (badPosition.has(index) || point.accuracyM > MAX_ACCURACY_M) continue;
      const sensorSpeed = finite(point.speedMps);
      if (sensorSpeed !== null && sensorSpeed >= 0 && sensorSpeed <= MAX_SPEED_MPS) {
        totals.maxSensorSpeedMps = Math.max(totals.maxSensorSpeedMps ?? -Infinity, sensorSpeed);
      }
      if (badElevation.has(index)) continue;
      const elevation = finite(point.elevationM);
      if (elevation !== null) totals.highestElevationM = Math.max(totals.highestElevationM ?? -Infinity, elevation);
    }
    return { edges, badElevation, badPosition };
  }
  function medianEdgeSpeed(edges, fromPoint, toPoint) {
    const speeds = [];
    for (let k = fromPoint; k < toPoint; k++) if (edges[k].durationMs) speeds.push(edges[k].distanceM / (edges[k].durationMs / 1e3));
    if (!speeds.length) return null;
    speeds.sort((a, b) => a - b);
    const middle = speeds.length >> 1;
    return speeds.length % 2 ? speeds[middle] : (speeds[middle - 1] + speeds[middle]) / 2;
  }
  function pointFeatures(points, edges, badElevation, liftLines) {
    const count = points.length;
    const times = points.map((point) => point.time == null ? null : Date.parse(point.time));
    const z = points.map((point, index) => badElevation.has(index) ? null : finite(point.elevationM));
    const chunkOf = new Int32Array(count);
    for (let index = 1; index < count; index++) {
      const edge = edges[index - 1];
      chunkOf[index] = chunkOf[index - 1] + (edge.invalid || edge.durationMs === null ? 1 : 0);
    }
    const intervals = edges.filter((edge) => !edge.invalid && edge.durationMs).map((edge) => edge.durationMs).sort((a, b) => a - b);
    const medianMs = intervals.length ? intervals[Math.floor(intervals.length / 2)] : 1e3;
    const half = Math.max(FEATURE_HALF_WINDOW_MS, medianMs * 1.5);
    const peakHalf = Math.max(PEAK_HALF_WINDOW_MS, medianMs);
    const cumulative = new Float64Array(count);
    for (let index = 1; index < count; index++) cumulative[index] = cumulative[index - 1] + edges[index - 1].distanceM;
    const windowOf = (index, halfMs) => {
      let lo = index, hi = index;
      while (lo > 0 && chunkOf[lo - 1] === chunkOf[index] && times[index] - times[lo - 1] <= halfMs) lo--;
      while (hi + 1 < count && chunkOf[hi + 1] === chunkOf[index] && times[hi + 1] - times[index] <= halfMs) hi++;
      return [lo, hi];
    };
    const features = new Array(count).fill(null);
    for (let index = 0; index < count; index++) {
      if (times[index] === null) continue;
      const [lo, hi] = windowOf(index, half);
      let n = 0, st = 0, sz = 0;
      for (let k = lo; k <= hi; k++) if (z[k] !== null) {
        n++;
        st += (times[k] - times[index]) / 1e3;
        sz += z[k];
      }
      let climbMps = null;
      const zMean = n ? sz / n : null;
      if (n >= 2) {
        const tMean = st / n;
        let stt = 0, stz = 0;
        for (let k = lo; k <= hi; k++) if (z[k] !== null) {
          const dt = (times[k] - times[index]) / 1e3 - tMean;
          stt += dt * dt;
          stz += dt * (z[k] - zMean);
        }
        climbMps = stt > 0 ? stz / stt : null;
      }
      const spanS = (times[hi] - times[lo]) / 1e3;
      const [peakLo, peakHi] = windowOf(index, peakHalf);
      const peakSpanS = (times[peakHi] - times[peakLo]) / 1e3;
      const peakMps = peakSpanS > 0 ? medianEdgeSpeed(edges, peakLo, peakHi) : null;
      const feature = {
        zMean,
        climbMps,
        speedMps: null,
        peakMps,
        peakLo,
        peakHi,
        label: "UNKNOWN",
        liftId: null
      };
      features[index] = feature;
      if (!(spanS > 0)) continue;
      const displacementM = meters(points[lo], points[hi]);
      const speedMps = displacementM / spanS;
      feature.speedMps = speedMps;
      if (climbMps !== null && climbMps >= HIKE_STEEP_CLIMB_MPS && speedMps >= HIKE_STEEP_MIN_MPS && speedMps < STATIONARY_MPS) {
        feature.label = "ASCENT";
        continue;
      }
      if (speedMps < STATIONARY_MPS) {
        feature.label = "STOP";
        continue;
      }
      if (climbMps !== null && climbMps >= LIFT_MIN_CLIMB_MPS && speedMps >= LIFT_MIN_MPS && speedMps <= LIFT_MAX_MPS && displacementM >= 10) {
        const lift = matchingLift(points[lo], points[hi], liftLines);
        if (lift) {
          feature.label = "LIFT";
          feature.liftId = lift.id;
          continue;
        }
        const pathM = cumulative[hi] - cumulative[lo];
        if (speedMps > GPS_LIFT_MIN_MPS && speedMps <= GPS_LIFT_MAX_MPS && climbMps >= GPS_LIFT_POINT_MIN_GRADE * speedMps && pathM > 0 && displacementM / pathM >= GPS_LIFT_MIN_STRAIGHTNESS) {
          feature.label = "LIFT_GPS";
          continue;
        }
      }
      if (climbMps !== null && climbMps >= HIKE_MIN_CLIMB_MPS && speedMps <= HIKE_MAX_MPS) feature.label = "ASCENT";
      else if (climbMps !== null ? climbMps <= -RUN_MIN_DROP_MPS && speedMps >= RUN_MIN_MPS || climbMps <= -RUN_STEEP_DROP_MPS || speedMps >= RUN_FAST_MPS && climbMps <= -RUN_FAST_MIN_DROP_MPS : speedMps >= RUN_NO_ELEVATION_MPS) feature.label = "RUN";
    }
    return { features, times };
  }
  function distanceToLift(point, lift) {
    let best = Infinity;
    for (const segment of lift.segments) {
      if (point.lat < segment.minLat - 2e-3 || point.lat > segment.maxLat + 2e-3 || point.lng < segment.minLng - 3e-3 || point.lng > segment.maxLng + 3e-3) continue;
      best = Math.min(best, distanceToLineSegment(point, segment));
    }
    return best;
  }
  function trackContext(track, edges, features, times, liftLines) {
    const liftById = new Map(liftLines.map((lift) => [lift.id, lift]));
    const context = {
      points: track.points,
      edges,
      features,
      liftById,
      duration: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) sum += edges[index].durationMs || 0;
        return sum;
      },
      distance: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) sum += edges[index].distanceM;
        return sum;
      },
      z: (index) => features[index]?.zMean ?? null,
      movedM: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) if (features[index]?.label !== "STOP") sum += edges[index].distanceM;
        return sum;
      },
      stopped: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) if (features[index]?.label === "STOP") sum += edges[index].durationMs || 0;
        return sum;
      },
      zRange: (startPoint, endPoint) => {
        let min = Infinity, max = -Infinity;
        for (let index = startPoint; index <= endPoint; index++) {
          const value = features[index]?.zMean;
          if (value != null) {
            min = Math.min(min, value);
            max = Math.max(max, value);
          }
        }
        return min <= max ? { min, max } : null;
      },
      inCorridor: (startPoint, endPoint, liftId) => {
        const lift = liftById.get(liftId);
        if (!lift) return false;
        for (let index = startPoint; index <= endPoint; index++) {
          if (edges[index - 1]?.invalid && edges[index]?.invalid) continue;
          if (distanceToLift(track.points[index], lift) > LIFT_CORRIDOR_M) return false;
        }
        return true;
      }
    };
    return context;
  }
  function trackAnalysis(track, liftLines, totals) {
    const { edges, badElevation, badPosition } = makeEdges(track, totals);
    const { features, times } = pointFeatures(track.points, edges, badElevation, liftLines);
    const context = trackContext(track, edges, features, times, liftLines);
    context.badElevation = badElevation;
    context.badPosition = badPosition;
    for (const [index, edge] of edges.entries()) if (!edge.invalid && features[index]?.label !== "STOP") totals.totalDistanceM += edge.distanceM;
    return context;
  }
  var emptyTotals = () => ({
    totalDistanceM: 0,
    ascentM: 0,
    descentM: 0,
    highestElevationM: null,
    totalElapsedMs: 0,
    completeTime: true,
    hasDistance: false,
    hasElevationChange: false,
    maxSensorSpeedMps: null
  });
  function rangeStats(context, startPoint, endPoint) {
    const { points, features, badElevation, badPosition } = context;
    let maxSpeedMps = null, descentM = 0, reference = null, top = null, bottom = null;
    for (let index = startPoint; index <= endPoint; index++) {
      const point = points[index];
      if (!badPosition.has(index) && !(point.accuracyM > MAX_ACCURACY_M)) {
        const sensor = finite(point.speedMps);
        const feature = features[index];
        const peak = feature && index < endPoint ? medianEdgeSpeed(context.edges, Math.max(feature.peakLo, startPoint), Math.min(feature.peakHi, endPoint)) : null;
        for (const speed of [sensor, peak]) if (speed != null && speed >= 0 && speed <= MAX_SPEED_MPS) maxSpeedMps = Math.max(maxSpeedMps ?? 0, speed);
      }
      const elevation = badElevation.has(index) ? null : finite(point.elevationM);
      if (elevation === null) continue;
      top = top === null ? elevation : Math.max(top, elevation);
      bottom = bottom === null ? elevation : Math.min(bottom, elevation);
      const edge = context.edges[index - 1];
      if (reference === null || index > startPoint && edge && (edge.invalid || edge.elevationDelta === null)) {
        reference = elevation;
        continue;
      }
      const change = elevation - reference;
      if (change <= -ELEVATION_HYSTERESIS_M) {
        descentM -= change;
        reference = elevation;
      } else if (change >= ELEVATION_HYSTERESIS_M) reference = elevation;
    }
    const durationMs = context.duration(startPoint, endPoint);
    const stoppedMs = context.stopped(startPoint, endPoint);
    return {
      distanceM: context.distance(startPoint, endPoint),
      durationMs,
      movingMs: durationMs - stoppedMs,
      stoppedMs,
      maxSpeedMps,
      descentM: top === null ? null : descentM,
      dropM: top === null ? null : top - bottom
    };
  }
  function runSegmentStats(activity) {
    const contexts = /* @__PURE__ */ new Map();
    const out = [];
    for (const segment of activity.segments || []) {
      if (segment.type !== "RUN") continue;
      const track = activity.tracks[segment.trackIndex];
      if (!track || segment.endPoint >= track.points.length) continue;
      if (!contexts.has(segment.trackIndex)) contexts.set(segment.trackIndex, trackAnalysis(track, [], emptyTotals()));
      out.push({ segment, ...rangeStats(contexts.get(segment.trackIndex), segment.startPoint, segment.endPoint) });
    }
    return out;
  }
  var BOARDING_WINDOW_MS = 5 * 6e4;
  var GAP_LIFT_BOARDING_MS = 3 * 6e4;
  var liftCache = /* @__PURE__ */ new Map();
  var mapEngine = () => globalThis.PowderlineMapEngine || null;
  var LIFT_DATA_TOTAL_MS = 1e4;
  var LIFT_DATA_ATTEMPTS = 2;
  function loadSkiDataWithin(loadSkiData, regionId, timeoutMs) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timer = null;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller?.abort();
        reject(new Error(`lift data timeout (${regionId})`));
      }, timeoutMs);
    });
    const request = Promise.resolve().then(() => loadSkiData(regionId, { signal: controller?.signal }));
    return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
  }
  var withinMs = (promise, ms) => {
    let timer = null;
    return Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("lift data timeout")), ms);
    })]).finally(() => clearTimeout(timer));
  };
  async function loadLiftData(regions, { loadSkiData = mapEngine()?.skiData, totalMs = LIFT_DATA_TOTAL_MS, attempts = LIFT_DATA_ATTEMPTS } = {}) {
    if (!regions?.length) return { liftGeojson: null, liftReferenceStatus: "outside_known_regions", liftReference: null };
    if (typeof loadSkiData !== "function") return { liftGeojson: null, liftReferenceStatus: "unavailable", liftReference: null };
    const deadline = Date.now() + totalMs;
    const loadRegion = async (region) => {
      const key = `${region.id}:${region.skiDataVersion || ""}`;
      for (let attempt = 1; attempt <= attempts; attempt++) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) break;
        if (!liftCache.has(key)) {
          const entry = loadSkiDataWithin(loadSkiData, region.id, remaining).then((result) => result?.geojson ? result : null).catch((error) => {
            if (liftCache.get(key) === entry) liftCache.delete(key);
            throw error;
          });
          liftCache.set(key, entry);
        }
        try {
          return { region, result: await withinMs(liftCache.get(key), remaining) };
        } catch {
        }
      }
      return { region, failed: true };
    };
    const outcomes = await Promise.all(regions.map(loadRegion));
    const features = [], used = [];
    for (const { region, result } of outcomes) {
      if (!result) continue;
      const lifts = (result.geojson.features || []).filter((feature) => feature.properties?.powderlineType === "lift");
      features.push(...lifts);
      used.push({ id: region.id, label: region.label, source: result.source, liftCount: lifts.length });
    }
    const failed = outcomes.some((outcome) => outcome.failed);
    if (!used.length) return { liftGeojson: null, liftReferenceStatus: failed ? "unavailable" : "no_lift_data", liftReference: { regions: regions.map((r) => ({ id: r.id, label: r.label })) } };
    return { liftGeojson: { type: "FeatureCollection", features }, liftReferenceStatus: "available", liftReference: { regions: used } };
  }
  var matchedLiftRegions = (activity, catalog) => rideSportKind(activity) === "general" ? [] : matchRegions(activity.tracks.flatMap((track) => track.points), catalog).slice(0, 3).map((region) => ({ id: region.id, label: region.label, skiDataVersion: region.skiDataVersion || "" }));
  async function loadLiftReference(activity, { catalog = mapEngine()?.regions?.() || [], loadSkiData = mapEngine()?.skiData, ...limits } = {}) {
    return loadLiftData(matchedLiftRegions(activity, catalog), { loadSkiData, ...limits });
  }

  // dist/ride-activity-view.mjs
  var SEGMENT_STYLE = Object.freeze({
    RUN: { label: "\uD65C\uAC15", color: "#38BDF8", dash: null },
    LIFT: { label: "\uB9AC\uD504\uD2B8", color: "#F59E0B", dash: null },
    ASCENT: { label: "\uD558\uC774\uD06C\uC5C5", color: "#10B981", dash: null },
    STOP: { label: "\uD734\uC2DD", color: "#A78BFA", dash: null },
    UNKNOWN: { label: "\uBBF8\uD655\uC778", color: "#94A3B8", dash: null },
    // not segment types: time the recording was paused / had no GPS fix (analysis v2), shown in the time ratio only
    PAUSE: { label: "\uC77C\uC2DC\uC815\uC9C0", color: "#94A3B8", dash: null },
    // shown as 기록 공백 (time without stored GPS fixes: rest, waiting, recording off ...), neutral grey, not an error red
    GPS_GAP: { label: "\uAE30\uB85D \uACF5\uBC31", color: "#94A3B8", dash: null }
    // unanalysed time without GPS = 미확인 grey everywhere
  });
  var SEGMENT_ORDER = ["RUN", "LIFT", "ASCENT", "STOP", "UNKNOWN"];
  var TIME_ORDER = [...SEGMENT_ORDER, "PAUSE", "GPS_GAP"];
  var isGap = (segment) => typeof segment.method === "string" && segment.method.startsWith("gps_gap");
  var SOURCE_LABEL = { RIDE_ON: "RIDE ON", FIT: "\uC678\uBD80 GPS \xB7 FIT", TCX: "\uC678\uBD80 GPS \xB7 TCX", GPX: "\uC678\uBD80 GPS \xB7 GPX", GARMIN: "Garmin" };
  var GARMIN_SOURCE_LABEL = { FIT: "Garmin \xB7 FIT", TCX: "Garmin \xB7 TCX", GPX: "Garmin \xB7 GPX", GARMIN: "Garmin" };
  function meters2(a, b) {
    const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 63710088e-1 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  var allPoints = (activity) => activity.tracks.flatMap((track) => track.points);
  var pointCount = (activity) => activity.tracks.reduce((sum, track) => sum + track.points.length, 0);
  var sourceLabel = (activity) => (activity.source?.provider === "garmin" ? GARMIN_SOURCE_LABEL : SOURCE_LABEL)[activity.source?.format] || activity.source?.format || "";
  var isExternal = (activity) => activity.source?.format !== "RIDE_ON";
  var hasTime = (activity) => activity.analysisState === "READY";
  var isGeneralSport = (activity) => rideSportKind(activity) === "general";
  var hasRoute = (activity) => activity.analysisState !== "NO_GPS" && activity.tracks.some((track) => track.points.length);
  var ACTIVITY_TYPES = [
    [/^RIDE$/, "\uC2A4\uD0A4\xB7\uC2A4\uB178\uBCF4\uB4DC \uB77C\uC774\uB529", "downhill_skiing"],
    [/SKIING_SNOWBOARDING/, "\uC2A4\uD0A4\xB7\uC2A4\uB178\uBCF4\uB4DC", "downhill_skiing"],
    [/SNOWBOARD/, "\uC2A4\uB178\uBCF4\uB4DC", "snowboarding"],
    [/BACKCOUNTRY/, "\uBC31\uCEE8\uD2B8\uB9AC \uC2A4\uD0A4", "downhill_skiing"],
    [/CROSS_COUNTRY_SKI|SKATE_SKI|NORDIC/, "\uD06C\uB85C\uC2A4\uCEE8\uD2B8\uB9AC \uC2A4\uD0A4", "nordic_walking"],
    [/SNOW_?SHOE/, "\uC2A4\uB178\uC288\uC789", "hiking"],
    [/SKI/, "\uC2A4\uD0A4", "downhill_skiing"],
    [/WINTER/, "\uACA8\uC6B8 \uC2A4\uD3EC\uCE20", "ac_unit"],
    [/TRAIL_RUN/, "\uD2B8\uB808\uC77C \uB7EC\uB2DD", "directions_run"],
    [/TREADMILL|INDOOR_RUN/, "\uC2E4\uB0B4 \uB7EC\uB2DD", "directions_run"],
    [/RUN/, "\uB7EC\uB2DD", "directions_run"],
    [/HIK|MOUNTAINEER/, "\uD558\uC774\uD0B9\xB7\uB4F1\uC0B0", "hiking"],
    [/WALK/, "\uAC77\uAE30", "directions_walk"],
    [/INDOOR_CYCL|VIRTUAL_RIDE/, "\uC2E4\uB0B4 \uC790\uC804\uAC70", "directions_bike"],
    [/MOUNTAIN_BIK/, "\uC0B0\uC545\uC790\uC804\uAC70", "directions_bike"],
    [/CYCL|BIK|RIDE/, "\uC790\uC804\uAC70", "directions_bike"],
    [/SWIM/, "\uC218\uC601", "pool"],
    [/STRENGTH|FITNESS|CARDIO|HIIT/, "\uADFC\uB825\xB7\uD53C\uD2B8\uB2C8\uC2A4", "fitness_center"],
    [/YOGA|PILATES|BREATH/, "\uC694\uAC00\xB7\uD544\uB77C\uD14C\uC2A4", "self_improvement"],
    [/ROW|PADDL|KAYAK|SURF/, "\uC218\uC0C1 \uC2A4\uD3EC\uCE20", "rowing"]
  ];
  function activityTypeKey(activity) {
    const type = activity?.source?.activityType;
    return typeof type === "string" && type.trim() ? type.trim().toUpperCase() : "RIDE";
  }
  function typeEntry(key) {
    return ACTIVITY_TYPES.find(([pattern]) => pattern.test(key)) || null;
  }
  function activityTypeLabel(key) {
    const entry = typeEntry(key);
    if (entry) return entry[1];
    return key.replace(/_WS$/, "").toLowerCase().split("_").filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join(" ") || key;
  }
  var activityTypeIcon = (key) => typeEntry(key)?.[2] || "sports";
  function activityTypeOptions(activities) {
    const counts = /* @__PURE__ */ new Map();
    for (const activity of activities) {
      const key = activityTypeKey(activity);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([key, count]) => ({ key, count, label: activityTypeLabel(key), icon: activityTypeIcon(key) }));
  }
  function resortOf(activity, catalog = globalThis.PowderlineMapEngine?.regions?.() || []) {
    const best = matchRegions(allPoints(activity), catalog)[0];
    return best ? { id: best.id, name: best.label } : null;
  }
  var pad = (n) => String(n).padStart(2, "0");
  var DAYS = ["\uC77C", "\uC6D4", "\uD654", "\uC218", "\uBAA9", "\uAE08", "\uD1A0"];
  var activityDate = (activity) => activity.startedAt || activity.importedAt;
  var dateLabel = (activity, opts) => activity.startedAt ? formatDate(activity.startedAt, opts) : `\uAC00\uC838\uC628 \uB0A0 ${formatDate(activity.importedAt)}`;
  function formatDate(iso, { weekday = false } = {}) {
    if (!iso) return "\u2014";
    const d = new Date(iso);
    return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}${weekday ? ` (${DAYS[d.getDay()]})` : ""}`;
  }
  function formatDuration(ms) {
    if (ms == null || !Number.isFinite(ms)) return "\u2014";
    const s = Math.round(ms / 1e3);
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }
  function formatShortDuration(ms) {
    if (ms == null || !Number.isFinite(ms)) return "\u2014";
    const m = Math.round(ms / 6e4);
    return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
  }
  var num = (value, digits = 0) => value == null || !Number.isFinite(value) ? null : value.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  var km = (m) => num(m == null ? null : m / 1e3, 1);
  var kmh = (mps) => num(mps == null ? null : mps * 3.6, 1);
  var whole = (value) => num(value == null ? null : Math.round(value));
  function formatBytes(value) {
    if (value == null) return "\u2014";
    return value < 1024 ? `${value} B` : value < 1048576 ? `${(value / 1024).toFixed(1)} KB` : `${(value / 1048576).toFixed(1)} MB`;
  }
  function seasonOf(iso) {
    if (!iso) return null;
    const d = new Date(iso), start = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
    return `${String(start % 100).padStart(2, "0")}/${String((start + 1) % 100).padStart(2, "0")}`;
  }
  var yearOf = (iso) => iso ? new Date(iso).getFullYear() : null;
  function yearsOf(activities) {
    return [...new Set(activities.map((a) => yearOf(activityDate(a))).filter(Number.isFinite))].sort((a, b) => b - a);
  }
  function seasonStats(activities) {
    const days = new Set(activities.map((a) => formatDate(activityDate(a))));
    const sum = (key) => {
      const values = activities.map((a) => a.summary?.[key]).filter((v) => v != null && Number.isFinite(v));
      return values.length ? values.reduce((s, v) => s + v, 0) : null;
    };
    return { days: activities.length ? days.size : 0, runDistanceM: sum("runDistanceM"), descentM: sum("descentM"), rideCount: sum("rideCount") };
  }
  function filterActivities(activities, { season = "all", resort = "all", year = "all", type = "all", query = "", order = "desc" } = {}) {
    const q = query.trim().toLowerCase();
    const out = activities.filter((a) => {
      if (type !== "all" && activityTypeKey(a) !== type) return false;
      if (year !== "all" && yearOf(activityDate(a)) !== Number(year)) return false;
      if (season !== "all" && seasonOf(activityDate(a)) !== season) return false;
      const r = resortOf(a);
      if (resort !== "all" && (r?.id || "unknown") !== resort) return false;
      if (!q) return true;
      const seasonLabel = seasonOf(activityDate(a));
      return [a.name, r?.name, formatDate(activityDate(a)), a.source?.fileName, seasonLabel && `${seasonLabel} \uC2DC\uC98C`].some((v) => v && String(v).toLowerCase().includes(q));
    });
    out.sort((a, b) => String(activityDate(a)).localeCompare(String(activityDate(b))));
    return order === "desc" ? out.reverse() : out;
  }
  function typedRuns(activity) {
    const runs = [];
    activity.tracks.forEach((track, trackIndex) => {
      const segs = activity.segments.filter((s) => s.trackIndex === trackIndex);
      const typeAt = new Array(Math.max(0, track.points.length - 1)).fill(null);
      for (const s of segs) for (let e = s.startPoint; e < s.endPoint && e < typeAt.length; e++) typeAt[e] = s.type;
      const cuts = new Set(track.breaks.map((b) => b.afterPointIndex));
      for (const s of segs) if (isGap(s)) for (let e = s.startPoint; e < s.endPoint; e++) cuts.add(e);
      for (let e = 0; e + 1 < track.points.length; e++) {
        const t0 = Date.parse(track.points[e].time), t1 = Date.parse(track.points[e + 1].time);
        if (t1 - t0 > 12e4) cuts.add(e);
      }
      let cur = null;
      for (let e = 0; e < typeAt.length; e++) {
        if (cuts.has(e)) {
          cur = null;
          continue;
        }
        const type = typeAt[e] || (segs.length ? "UNKNOWN" : null);
        if (!cur || cur.type !== type) {
          cur = { trackIndex, type, start: e, end: e + 1 };
          runs.push(cur);
        } else cur.end = e + 1;
      }
    });
    return runs;
  }
  function routeFeatures(activity, { range = null, maxCoords = 8e3 } = {}) {
    const parts = [];
    for (const run of typedRuns(activity)) {
      let { trackIndex, type, start, end } = run;
      if (range) {
        if (trackIndex !== range.trackIndex) continue;
        start = Math.max(start, range.start);
        end = Math.min(end, range.end);
        if (end <= start) continue;
        type = "RUN";
      }
      parts.push({ trackIndex, type: type || "UNKNOWN", start, end });
    }
    const total = parts.reduce((sum, part) => sum + part.end - part.start + 1, 0);
    const stride = Math.max(1, Math.ceil(total / maxCoords));
    let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
    const lines = [];
    for (const part of parts) {
      const points = activity.tracks[part.trackIndex].points;
      const coords = [];
      for (let i = part.start; i <= part.end; i += stride) coords.push(points[i]);
      if (coords.at(-1) !== points[part.end]) coords.push(points[part.end]);
      const lngLat = coords.filter(Boolean).map((q) => [q.lng, q.lat]);
      if (lngLat.length < 2) continue;
      for (const [lng, lat] of lngLat) {
        west = Math.min(west, lng);
        east = Math.max(east, lng);
        south = Math.min(south, lat);
        north = Math.max(north, lat);
      }
      lines.push({ type: part.type, coords: lngLat, t0: Date.parse(points[part.start]?.time) || null, t1: Date.parse(points[part.end]?.time) || null });
    }
    if (!range && hasTime(activity)) {
      const connected = /* @__PURE__ */ new Set();
      const inferredLifts = new Set(activityTimeline(activity).filter((e) => e.estimated).map((e) => `${e.t0}/${e.t1}`));
      const connector = (a, b) => {
        if (!a || !b || ![a.lng, a.lat, b.lng, b.lat].every(Number.isFinite)) return;
        const t0 = Date.parse(a.time), t1 = Date.parse(b.time);
        if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 <= t0) return;
        const key = `${t0}/${t1}`;
        if (connected.has(key) || inferredLifts.has(key)) return;
        connected.add(key);
        const coords = [[a.lng, a.lat], [b.lng, b.lat]];
        lines.push({ type: "UNKNOWN", coords, t0, t1, estimated: true });
        for (const [lng, lat] of coords) {
          west = Math.min(west, lng);
          east = Math.max(east, lng);
          south = Math.min(south, lat);
          north = Math.max(north, lat);
        }
      };
      for (const gap of activityTimeline(activity)) {
        if (!gap.gap || gap.estimated || gap.trackIndex == null) continue;
        const points = activity.tracks[gap.trackIndex]?.points;
        connector(points?.[gap.startPoint], points?.[gap.endPoint]);
      }
      activity.tracks.forEach((track, index) => {
        const cuts = new Set((track.breaks || []).map((b) => b.afterPointIndex));
        for (let i = 0; i < track.points.length - 1; i++) {
          const a = track.points[i], b = track.points[i + 1];
          if (cuts.has(i) || Date.parse(b.time) - Date.parse(a.time) > 12e4) connector(a, b);
        }
        const next = activity.tracks[index + 1]?.points?.[0];
        if (next) connector(track.points.at(-1), next);
      });
    }
    if (!lines.length) return null;
    const first = range ? lines[0]?.coords[0] : activity.tracks.find((track) => track.points.length)?.points[0];
    const last = range ? lines.at(-1)?.coords.at(-1) : [...activity.tracks].reverse().find((track) => track.points.length)?.points.at(-1);
    return {
      lines,
      start: Array.isArray(first) ? first : [first.lng, first.lat],
      end: Array.isArray(last) ? last : [last.lng, last.lat],
      bounds: [[west, south], [east, north]]
    };
  }
  function activityTimeline(activity) {
    const out = [];
    activity.segments.forEach((segment, index) => {
      const points = activity.tracks[segment.trackIndex]?.points;
      const t0 = Date.parse(points?.[segment.startPoint]?.time), t1 = Date.parse(points?.[segment.endPoint]?.time);
      if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 < t0) return;
      const method = segment.method || "";
      const estimated = method.startsWith("lift_gap");
      const gap = method.startsWith("gps_gap") || method.startsWith("recording_pause");
      out.push({
        index,
        type: SEGMENT_STYLE[segment.type] ? segment.type : "UNKNOWN",
        t0,
        t1,
        trackIndex: segment.trackIndex,
        startPoint: segment.startPoint,
        endPoint: segment.endPoint,
        liftId: segment.liftId || null,
        estimated,
        gap,
        measured: !estimated && !gap,
        pause: method.startsWith("recording_pause")
      });
    });
    out.sort((a, b) => a.t0 - b.t0);
    for (let i = out.length - 1; i > 0; i--) if (out[i].t0 > out[i - 1].t1) {
      out.splice(i, 0, { index: -1, type: "UNKNOWN", t0: out[i - 1].t1, t1: out[i].t0, estimated: false, gap: true, measured: false, pause: false });
    }
    return out;
  }
  function timelineAt(timeline, t) {
    let lo = 0, hi = timeline.length - 1;
    while (lo <= hi) {
      const mid = lo + hi >> 1;
      if (timeline[mid].t1 < t) lo = mid + 1;
      else if (timeline[mid].t0 > t) hi = mid - 1;
      else return timeline[mid];
    }
    return null;
  }
  function clipLiftLine(coordinates, from, to) {
    if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
    const kx = Math.cos((from.lat + to.lat) / 2 * Math.PI / 180);
    const along = [0];
    for (let i = 1; i < coordinates.length; i++) along.push(along[i - 1] + Math.hypot((coordinates[i][0] - coordinates[i - 1][0]) * kx, coordinates[i][1] - coordinates[i - 1][1]));
    const project = (q) => {
      let best = { d: Infinity, s: 0, at: coordinates[0] };
      for (let i = 1; i < coordinates.length; i++) {
        const a = coordinates[i - 1], b = coordinates[i], vx = (b[0] - a[0]) * kx, vy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((q.lng - a[0]) * kx * vx + (q.lat - a[1]) * vy) / (vx * vx + vy * vy || 1)));
        const px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, d = Math.hypot((q.lng - px) * kx, q.lat - py);
        if (d < best.d) best = { d, s: along[i - 1] + t * (along[i] - along[i - 1]), at: [px, py] };
      }
      return best;
    };
    const p0 = project(from), p1 = project(to);
    const [lo, hi] = p0.s <= p1.s ? [p0, p1] : [p1, p0];
    const middle = coordinates.filter((_, i) => along[i] > lo.s && along[i] < hi.s).map((c) => [c[0], c[1]]);
    const line = [lo.at, ...middle, hi.at];
    return p0.s <= p1.s ? line : line.reverse();
  }
  function sampleAt(series, t) {
    if (!series?.length || !Number.isFinite(t)) return null;
    let lo = 0, hi = series.length - 1;
    if (t <= series[0].x) return { sample: series[0], gap: false };
    if (t >= series[hi].x) return { sample: series[hi], gap: false };
    while (hi - lo > 1) {
      const mid = lo + hi >> 1;
      if (series[mid].x <= t) lo = mid;
      else hi = mid;
    }
    if (series[hi].gapBefore) return { sample: null, gap: true };
    return { sample: t - series[lo].x <= series[hi].x - t ? series[lo] : series[hi], gap: false };
  }
  function displayValueAt(series, key, t, { interpolate = false } = {}) {
    if (!Number.isFinite(t) || !series?.length) return null;
    let before = null, after = null;
    for (const point of series) {
      if (point[key] == null || !Number.isFinite(point[key])) continue;
      if (point.x <= t) before = point;
      if (point.x >= t) {
        after = point;
        break;
      }
    }
    if (interpolate) {
      if (!before || !after) return null;
      if (before.x === after.x) return before[key];
      return before[key] + (after[key] - before[key]) * (t - before.x) / (after.x - before.x);
    }
    if (!before) return after?.[key] ?? null;
    if (!after) return before[key];
    return t - before.x <= after.x - t ? before[key] : after[key];
  }
  function routeGeometry(activity, { w = 320, h = 180, p = 14, maxPoints = 1500 } = {}) {
    const pts = allPoints(activity);
    if (!pts.length) return null;
    let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
    for (const q of pts) {
      west = Math.min(west, q.lng);
      east = Math.max(east, q.lng);
      south = Math.min(south, q.lat);
      north = Math.max(north, q.lat);
    }
    const kx = Math.cos((north + south) / 2 * Math.PI / 180);
    const spanX = Math.max((east - west) * kx, 1e-6), spanY = Math.max(north - south, 1e-6);
    const scale = Math.min((w - 2 * p) / spanX, (h - 2 * p) / spanY);
    const ox = (w - spanX * scale) / 2, oy = (h - spanY * scale) / 2;
    const xy = (q) => [+(ox + (q.lng - west) * kx * scale).toFixed(1), +(h - oy - (q.lat - south) * scale).toFixed(1)];
    const stride = Math.max(1, Math.ceil(pts.length / maxPoints));
    const lines = [];
    const pieces = activity.segments.length && hasTime(activity) ? typedRuns(activity) : activity.tracks.flatMap((track, trackIndex) => {
      const out = [], cuts = new Set(track.breaks.map((b) => b.afterPointIndex));
      let start = 0;
      for (let e = 0; e < track.points.length - 1; e++) if (cuts.has(e)) {
        out.push({ trackIndex, type: null, start, end: e });
        start = e + 1;
      }
      out.push({ trackIndex, type: null, start, end: track.points.length - 1 });
      return out;
    });
    for (const piece of pieces) {
      const points = activity.tracks[piece.trackIndex].points;
      const coords = [];
      for (let i = piece.start; i <= piece.end; i++) if (i === piece.start || i === piece.end || i % stride === 0) coords.push(xy(points[i]));
      if (coords.length >= 2) lines.push({ type: piece.type, coords });
    }
    const first = activity.tracks.find((t) => t.points.length)?.points[0];
    const lastTrack = [...activity.tracks].reverse().find((t) => t.points.length);
    return { w, h, lines, start: first ? xy(first) : null, end: lastTrack ? xy(lastTrack.points.at(-1)) : null };
  }
  function telemetrySeries(activity, { maxPoints = 300 } = {}) {
    const timed = hasTime(activity);
    const raw = [];
    for (const track of activity.tracks) {
      const cuts = new Set(track.breaks.map((b) => b.afterPointIndex));
      track.points.forEach((q, i) => {
        const prev = i && !cuts.has(i - 1) ? track.points[i - 1] : null;
        let speed = q.speedMps;
        if (speed == null && prev && timed) {
          const dt = (Date.parse(q.time) - Date.parse(prev.time)) / 1e3;
          speed = dt > 0 && dt <= 120 ? meters2(prev, q) / dt : null;
        }
        if (speed != null && speed > 45) speed = null;
        const gap = Boolean(prev && timed && Date.parse(q.time) - Date.parse(prev.time) > 12e4);
        raw.push({ x: timed ? Date.parse(q.time) : raw.length, elevation: q.elevationM, speed, gapBefore: i === 0 ? raw.length > 0 : cuts.has(i - 1) || gap });
      });
    }
    const stride = Math.max(1, Math.ceil(raw.length / maxPoints));
    const out = [];
    let bucket = [];
    const flush = () => {
      if (!bucket.length) return;
      const vals = (key) => bucket.map((b) => b[key]).filter((v) => v != null && Number.isFinite(v));
      const el = vals("elevation"), sp = vals("speed");
      out.push({
        x: bucket[0].x,
        gapBefore: bucket[0].gapBefore,
        elevation: el.length ? el.reduce((s, v) => s + v, 0) / el.length : null,
        speed: sp.length ? Math.max(...sp) : null
      });
      bucket = [];
    };
    for (const point of raw) {
      if (point.gapBefore || bucket.length >= stride) flush();
      bucket.push(point);
    }
    flush();
    return out;
  }
  function heartRate(activity) {
    const hr = allPoints(activity).map((q) => q.heartRateBpm).filter((v) => v != null && v > 0);
    return hr.length ? { avg: Math.round(hr.reduce((s, v) => s + v, 0) / hr.length), max: Math.max(...hr) } : null;
  }
  function elevationRange(activity) {
    const z = allPoints(activity).map((q) => q.elevationM).filter((v) => v != null && Number.isFinite(v));
    if (!z.length) return null;
    let min = Infinity, max = -Infinity;
    for (const v of z) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { min, max };
  }
  function timeShares(summary) {
    if (!summary) return null;
    const ms = {
      RUN: summary.runDurationMs,
      LIFT: summary.liftDurationMs,
      ASCENT: summary.ascentDurationMs,
      STOP: summary.stopDurationMs,
      UNKNOWN: summary.unknownDurationMs,
      PAUSE: summary.pauseDurationMs,
      GPS_GAP: summary.gpsGapDurationMs
    };
    const total = Object.values(ms).reduce((s, v) => s + (v || 0), 0);
    if (!total) return null;
    return { total, items: TIME_ORDER.map((type) => ({ type, ms: ms[type] || 0, pct: Math.round((ms[type] || 0) / total * 1e3) / 10 })) };
  }
  function storedRunStats(activity) {
    const stats2 = activity.summary?.runStats;
    const runs = (activity.segments || []).filter((segment) => segment.type === "RUN");
    if (!Array.isArray(stats2) || stats2.length !== runs.length) return null;
    return runs.map((segment, index) => ({ segment, ...stats2[index] })).filter(({ segment }) => activity.tracks[segment.trackIndex] && segment.endPoint < activity.tracks[segment.trackIndex].points.length);
  }
  function runList(activity) {
    return (storedRunStats(activity) || runSegmentStats(activity)).map(({ segment, distanceM, dropM, descentM, durationMs, movingMs, maxSpeedMps }, index) => {
      const t0 = Date.parse(activity.tracks[segment.trackIndex].points[segment.startPoint]?.time);
      const timed = Number.isFinite(t0);
      return {
        index: index + 1,
        startedAt: timed ? new Date(t0).toISOString() : null,
        range: { trackIndex: segment.trackIndex, start: segment.startPoint, end: segment.endPoint },
        distanceM,
        dropM,
        descentM,
        durationMs: timed ? durationMs : null,
        maxSpeedMps,
        averageSpeedMps: timed && movingMs > 0 ? distanceM / (movingMs / 1e3) : null
      };
    });
  }
  function segmentCounts(activity) {
    const counts = Object.fromEntries(SEGMENT_ORDER.map((t) => [t, 0]));
    for (const s of activity.segments) counts[s.type] = (counts[s.type] || 0) + 1;
    return counts;
  }
  function approxBytes(activity) {
    try {
      return new Blob([JSON.stringify(activity)]).size;
    } catch {
      return null;
    }
  }

  // src/ride-activity-share-card.mjs
  var CARD_W = 1080;
  var CARD_H = 1920;
  var PAD = 64;
  var FONT = "Inter, 'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif";
  var ICON = "'Material Symbols Outlined'";
  var CYAN = "#38BDF8";
  var INK = "#F8FAFC";
  var MUTED = "rgba(226, 232, 240, 0.78)";
  var LINE = "rgba(148, 163, 184, 0.28)";
  var LOGO_URL = "./assets/powderline-logo.png";
  var font = (size, weight = 400, style = "") => `${style ? `${style} ` : ""}${weight} ${size}px ${FONT}`;
  var tr = (text) => globalThis.PowderlineI18n?.tr ? globalThis.PowderlineI18n.tr(text) : text;
  var trIn = (context, text) => globalThis.PowderlineI18n?.trIn ? globalThis.PowderlineI18n.trIn(context, text) : text;
  var FONT_WAIT_MS = 1500;
  var fontsPromise = null;
  var logoPromise = null;
  function loadFonts() {
    if (typeof document === "undefined" || !document.fonts?.load) return Promise.resolve();
    const wanted2 = [font(40, 400), font(40, 600), font(40, 700), font(120, 700, "italic"), `48px ${ICON}`];
    fontsPromise ||= Promise.all(wanted2.map((f) => document.fonts.load(f, "POWDERLINE 0123 \uAC00\uB098").catch(() => null)));
    return fontsPromise;
  }
  var within = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);
  function loadLogo() {
    logoPromise ||= loadImage(LOGO_URL).then((bitmap) => {
      if (!bitmap) logoPromise = null;
      return bitmap;
    });
    return logoPromise;
  }
  function preloadShareCardAssets() {
    void loadFonts();
    void loadLogo();
  }
  async function loadImage(source) {
    try {
      if (source instanceof Blob) return await createImageBitmap(source);
      const response = await fetch(source);
      if (!response.ok) return null;
      return await createImageBitmap(await response.blob());
    } catch {
      return null;
    }
  }
  function ellipsize(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let s = text;
    while (s.length > 1 && ctx.measureText(`${s}\u2026`).width > maxWidth) s = s.slice(0, -1);
    return `${s.trimEnd()}\u2026`;
  }
  function wrap(ctx, text, maxWidth, maxLines) {
    const out = [];
    for (const paragraph of String(text).split("\n")) {
      let line = "";
      for (const token of paragraph.split(/(\s+)/)) {
        const next = line + token;
        if (ctx.measureText(next).width <= maxWidth) {
          line = next;
          continue;
        }
        if (line.trim()) out.push(line.trim());
        line = token.trimStart();
        while (ctx.measureText(line).width > maxWidth) {
          let cut = line.length;
          while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--;
          out.push(line.slice(0, cut));
          line = line.slice(cut);
        }
      }
      if (line.trim()) out.push(line.trim());
    }
    if (out.length > maxLines) {
      let last = out[maxLines - 1];
      out.length = maxLines;
      while (last.length > 1 && ctx.measureText(`${last}\u2026`).width > maxWidth) last = last.slice(0, -1);
      out[maxLines - 1] = `${last.trimEnd()}\u2026`;
    }
    return out;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function icon(ctx, name, x, y, size, color) {
    ctx.save();
    ctx.font = `${size}px ${ICON}`;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(name, x, y);
    ctx.restore();
  }
  var n0 = (v) => v == null || !Number.isFinite(Number(v)) ? null : v;
  function hm(ms) {
    if (n0(ms) == null) return null;
    const m = Math.round(ms / 6e4);
    return m >= 60 ? [[String(Math.floor(m / 60)), "h"], [String(m % 60).padStart(2, "0"), "min"]] : [[String(m), "min"]];
  }
  function seeded(seedText) {
    let h = 2166136261;
    for (const c of String(seedText)) {
      h ^= c.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return () => {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      return (h >>> 0) % 1e4 / 1e4;
    };
  }
  function ridge(ctx, rand, base, amp, step, fill, snow) {
    const pts = [];
    let y = base - amp * rand();
    for (let x = -40; x <= CARD_W + 40; x += step) {
      y = Math.min(base, Math.max(base - amp, y + (rand() - 0.5) * amp * 0.9));
      pts.push([x, y]);
    }
    ctx.beginPath();
    ctx.moveTo(-40, CARD_H);
    for (const [x, py] of pts) ctx.lineTo(x, py);
    ctx.lineTo(CARD_W + 40, CARD_H);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (snow) {
      ctx.save();
      ctx.clip();
      const g = ctx.createLinearGradient(0, base - amp, 0, base - amp * 0.35);
      g.addColorStop(0, "rgba(226, 238, 250, 0.55)");
      g.addColorStop(1, "rgba(226, 238, 250, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, base - amp, CARD_W, amp);
      ctx.restore();
    }
  }
  function defaultBackground(ctx, seed) {
    const sky = ctx.createLinearGradient(0, 0, 0, CARD_H);
    sky.addColorStop(0, "#0B1626");
    sky.addColorStop(0.35, "#16324F");
    sky.addColorStop(0.62, "#21486D");
    sky.addColorStop(1, "#0A1422");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    const rand = seeded(seed);
    ridge(ctx, rand, 880, 330, 90, "#2C5277", true);
    ridge(ctx, rand, 1e3, 260, 70, "#1E3B58", true);
    ridge(ctx, rand, 1120, 200, 55, "#132A42", false);
  }
  function photoBackground(ctx, img) {
    const k = Math.max(CARD_W / img.width, CARD_H / img.height);
    const w = img.width * k, h = img.height * k;
    ctx.drawImage(img, (CARD_W - w) / 2, (CARD_H - h) * 0.4, w, h);
  }
  function overlays(ctx) {
    const top = ctx.createLinearGradient(0, 0, 0, 410);
    top.addColorStop(0, "rgba(6, 14, 26, 0.68)");
    top.addColorStop(0.65, "rgba(6, 14, 26, 0.18)");
    top.addColorStop(1, "rgba(6, 14, 26, 0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, CARD_W, 410);
    const bottom = ctx.createLinearGradient(0, 1080, 0, CARD_H);
    bottom.addColorStop(0, "rgba(6, 14, 26, 0)");
    bottom.addColorStop(0.22, "rgba(6, 14, 26, 0.62)");
    bottom.addColorStop(0.5, "rgba(6, 14, 26, 0.84)");
    bottom.addColorStop(1, "rgba(6, 14, 26, 0.92)");
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 1080, CARD_W, CARD_H - 1080);
  }
  function footerMountains(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    const rand = seeded("powderline-footer");
    ridge(ctx, rand, CARD_H, 44, 46, "rgba(30, 58, 86, 0.75)", true);
    ridge(ctx, rand, CARD_H, 24, 34, "rgba(10, 20, 34, 0.95)", false);
    ctx.restore();
  }
  function simplify(points, tolerance) {
    if (points.length <= 2) return points;
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    const t2 = tolerance * tolerance;
    while (stack.length) {
      const [first, last] = stack.pop();
      const [ax, ay] = points[first], [bx, by] = points[last];
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      let worst = -1, worstD = t2;
      for (let i = first + 1; i < last; i++) {
        const [px, py] = points[i];
        let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = ax + t * dx - px, ey = ay + t * dy - py, d = ex * ex + ey * ey;
        if (d > worstD) {
          worstD = d;
          worst = i;
        }
      }
      if (worst > 0) {
        keep[worst] = 1;
        stack.push([first, worst], [worst, last]);
      }
    }
    return points.filter((_, i) => keep[i]);
  }
  var TRACK_TOLERANCE_PX = 0.6;
  var SPLIT_KINDS_IGNORED = /* @__PURE__ */ new Set(["LAP"]);
  function drawTrack(ctx, box, activity, bearing) {
    const runs = [];
    for (const track of activity.tracks || []) {
      const after = new Set((track.breaks || []).filter((b2) => !SPLIT_KINDS_IGNORED.has(b2?.kind) && Number.isInteger(b2?.afterPointIndex)).map((b2) => b2.afterPointIndex));
      let run = [];
      (track.points || []).forEach((p, i) => {
        if (Number.isFinite(p?.lng) && Number.isFinite(p?.lat)) run.push(p);
        if (after.has(i) && run.length) {
          runs.push(run);
          run = [];
        }
      });
      if (run.length) runs.push(run);
    }
    const fixes = runs.flat();
    if (fixes.length < 2) return false;
    const elevated = fixes.filter((p) => Number.isFinite(p.elevationM));
    const high = elevated.length ? elevated.reduce((best, p) => p.elevationM > best.elevationM ? p : best) : null;
    const low = elevated.length ? elevated.reduce((best, p) => p.elevationM < best.elevationM ? p : best) : null;
    let lat0 = 0, lng0 = 0;
    for (const p of fixes) {
      lat0 += p.lat;
      lng0 += p.lng;
    }
    lat0 /= fixes.length;
    lng0 /= fixes.length;
    const cos = Math.cos(lat0 * Math.PI / 180), b = (bearing || 0) * Math.PI / 180;
    const local = (p) => {
      const x = (p.lng - lng0) * 111320 * cos, y = (p.lat - lat0) * 110540;
      return [x * Math.cos(b) - y * Math.sin(b), x * Math.sin(b) + y * Math.cos(b)];
    };
    const projectedRuns = runs.map((run) => run.map(local));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const run of projectedRuns) for (const [x, y] of run) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const k = Math.min(box.w / Math.max(maxX - minX, 1), box.h / Math.max(maxY - minY, 1));
    const ox = box.x + (box.w - (maxX - minX) * k) / 2, oy = box.y + (box.h - (maxY - minY) * k) / 2;
    const screenOf = ([x, y]) => [ox + (x - minX) * k, oy + (maxY - y) * k];
    const toScreen = (p) => screenOf(local(p));
    const paths = projectedRuns.map((run) => simplify(run.map(screenOf), TRACK_TOLERANCE_PX));
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const path of paths) {
      path.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (path.length === 1) ctx.lineTo(path[0][0] + 0.01, path[0][1]);
    }
    for (const [width, alpha] of [[32, 0.05], [24, 0.09], [16, 0.2]]) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 5;
    ctx.stroke();
    if (high && low) {
      const marker = (p, fill) => {
        const [x, y] = toScreen(p);
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#0B1626";
        ctx.stroke();
      };
      marker(low, "rgba(248, 250, 252, 0.85)");
      if (high !== low) marker(high, CYAN);
    }
    ctx.restore();
    return true;
  }
  function profilePieces(series, timeline) {
    const value = (t, inferred) => displayValueAt(series, "elevation", t, { interpolate: inferred });
    return timeline.map((e) => {
      const inferred = Boolean(e.gap || e.estimated || !e.measured);
      const samples = inferred ? [] : series.filter((p) => p.x > e.t0 && p.x < e.t1 && Number.isFinite(p.elevation));
      const points = [{ x: e.t0, y: value(e.t0, inferred) }, ...samples.map((p) => ({ x: p.x, y: p.elevation })), { x: e.t1, y: value(e.t1, inferred) }].filter((p) => Number.isFinite(p.y));
      return { type: e.type, inferred, points };
    }).filter((p) => p.points.length > 1);
  }
  function drawProfile(ctx, box, series, timeline) {
    const pieces = series?.length && timeline?.length ? profilePieces(series, timeline) : [];
    const points = pieces.flatMap((p) => p.points).sort((a, b) => a.x - b.x);
    if (points.length < 2) return false;
    const x0 = points[0].x, x1 = points.at(-1).x;
    const ys = points.map((p) => p.y);
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const step = [50, 100, 200, 250, 500].find((s) => (y1 - y0) / s <= 4) || 1e3;
    y0 = Math.floor(y0 / step) * step;
    y1 = Math.ceil(y1 / step) * step;
    if (y1 - y0 < step) y1 = y0 + step;
    const plot = box;
    const X = (x) => plot.x + (x - x0) / Math.max(x1 - x0, 1) * plot.w, Y = (y) => plot.y + plot.h - (y - y0) / (y1 - y0) * plot.h;
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.13)";
    ctx.lineWidth = 1;
    for (let v = y0; v <= y1 + 0.1; v += step) {
      const y = Y(v);
      ctx.beginPath();
      ctx.moveTo(plot.x, y);
      ctx.lineTo(plot.x + plot.w, y);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(0, plot.y, 0, plot.y + plot.h);
    g.addColorStop(0, "rgba(56, 189, 248, 0.26)");
    g.addColorStop(1, "rgba(56, 189, 248, 0.02)");
    ctx.beginPath();
    ctx.moveTo(X(points[0].x), plot.y + plot.h);
    for (const q of points) ctx.lineTo(X(q.x), Y(q.y));
    ctx.lineTo(X(points.at(-1).x), plot.y + plot.h);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    points.forEach((q, i) => i ? ctx.lineTo(X(q.x), Y(q.y)) : ctx.moveTo(X(q.x), Y(q.y)));
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
    return true;
  }
  async function renderShareCard(data, canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(CARD_W, CARD_H) : Object.assign(document.createElement("canvas"), { width: CARD_W, height: CARD_H }), timing = null) {
    const now = () => typeof performance !== "undefined" ? performance.now() : Date.now();
    let mark = now();
    const lap = (key) => {
      const t = now();
      if (timing) timing[key] = Math.round(t - mark);
      mark = t;
    };
    await within(loadFonts(), FONT_WAIT_MS);
    lap("fonts");
    const composeStart = now();
    let trackMs = 0, profileMs = 0;
    const { activity: a, resort } = data;
    const s = a.summary || {};
    const ctx = canvas.getContext("2d");
    ctx.textBaseline = "alphabetic";
    const [photo, logo] = await Promise.all([data.photo ? loadImage(data.photo) : null, loadLogo()]);
    if (photo) photoBackground(ctx, photo);
    else defaultBackground(ctx, a.id);
    overlays(ctx);
    const TOP = 56;
    const LOGO_H = 88;
    let logoW;
    if (logo) {
      logoW = logo.width / logo.height * LOGO_H;
      ctx.drawImage(logo, CARD_W - PAD - logoW, TOP, logoW, LOGO_H);
    } else {
      ctx.font = font(60, 700, "italic");
      logoW = ctx.measureText("POWDERLINE").width;
      ctx.fillStyle = INK;
      ctx.fillText("POWDERLINE", CARD_W - PAD - logoW, TOP + 68);
    }
    ctx.font = font(54, 700);
    const titleLines = wrap(ctx, data.title, CARD_W - PAD * 2 - logoW - 32, 2);
    const titleY = TOP + 44;
    ctx.fillStyle = INK;
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 12;
    titleLines.forEach((line, i) => ctx.fillText(line, PAD, titleY + i * 62));
    ctx.shadowBlur = 0;
    const date = tr(dateLabel(a, { weekday: true }));
    const dateY = titleY + (titleLines.length - 1) * 62 + 52;
    ctx.font = font(32, 500);
    ctx.fillStyle = INK;
    ctx.fillText(date, PAD, dateY);
    if (resort?.name) {
      const pinX = PAD + ctx.measureText(date).width + 22;
      icon(ctx, "location_on", pinX, dateY - 11, 33, CYAN);
      ctx.font = font(32, 500);
      ctx.fillStyle = INK;
      const right = dateY - 36 < TOP + LOGO_H ? CARD_W - PAD - logoW - 32 : CARD_W - PAD;
      ctx.fillText(ellipsize(ctx, tr(resort.name), right - pinX - 44), pinX + 41, dateY);
    }
    if (data.memo?.trim()) {
      ctx.font = font(32, 400);
      const open2 = "\u201C", close2 = "\u201D";
      const qo = ctx.measureText(open2).width + 6, qc = ctx.measureText(close2).width + 6;
      const lines = wrap(ctx, data.memo.trim(), CARD_W - PAD * 2 - qo - qc, 2);
      const memoY = dateY + 50;
      ctx.fillStyle = CYAN;
      ctx.fillText(open2, PAD, memoY);
      ctx.fillStyle = MUTED;
      lines.forEach((line, i) => ctx.fillText(line, PAD + qo, memoY + i * 42));
      const last = lines.length - 1;
      ctx.fillStyle = CYAN;
      ctx.fillText(close2, PAD + qo + ctx.measureText(lines[last]).width + 6, memoY + last * 42);
    }
    const ROW1_H = 134, ROW2_H = 112;
    const panelH = 300, panelBottom = 1862;
    const panelY = panelBottom - panelH;
    const row2Y = panelY - 20 - ROW2_H, row1Y = row2Y - 24 - ROW1_H;
    const BIG = { icon: 48, label: 28, value: 66, labelY: 38, iconY: 66, valueY: 108 };
    const SMALL = { icon: 40, label: 25, value: 50, labelY: 33, iconY: 58, valueY: 90 };
    const stat = (x, w, top, iconName, label, value, unit, opts = {}) => {
      label = trIn("card", label);
      unit = unit ? trIn("unit", unit) : unit;
      if (opts.note) opts = { ...opts, note: tr(opts.note) };
      const S = opts.small ? SMALL : BIG;
      const iconSize = S.icon;
      icon(ctx, iconName, x, top + S.iconY, iconSize, INK);
      const tx = x + iconSize + 8;
      ctx.font = font(S.label, 400);
      ctx.fillStyle = MUTED;
      ctx.fillText(ellipsize(ctx, label, x + w - tx - 8), tx, top + S.labelY);
      const vy = top + S.valueY;
      const parts = Array.isArray(value) ? value : [[value ?? "\u2014", value == null ? "" : unit]];
      const room = x + w - tx - 8;
      const widthAt = (size2) => parts.reduce((sum, [v, u]) => {
        ctx.font = font(size2, 700, "italic");
        let wv = ctx.measureText(String(v)).width + 8;
        if (u) {
          ctx.font = font(Math.round(size2 * 0.46), 400, "italic");
          wv += ctx.measureText(u).width + 12;
        }
        return sum + wv;
      }, 0);
      let size = S.value;
      while (size > 22 && widthAt(size) > room) size -= 2;
      let vx = tx;
      for (const [v, u] of parts) {
        ctx.font = font(size, 700, "italic");
        ctx.fillStyle = opts.color && v !== "\u2014" ? opts.color : INK;
        ctx.fillText(String(v), vx, vy);
        vx += ctx.measureText(String(v)).width + 8;
        if (u) {
          ctx.font = font(Math.round(size * 0.46), 400, "italic");
          ctx.fillStyle = INK;
          ctx.fillText(u, vx, vy);
          vx += ctx.measureText(u).width + 12;
        }
      }
      if (opts.note) {
        ctx.font = font(19, 600);
        ctx.fillStyle = "#F59E0B";
        ctx.fillText(ellipsize(ctx, opts.note, x + w - tx - 8), tx, vy + 24);
      }
    };
    const g = a.garminStats || {};
    const route = hasRoute(a), general = isGeneralSport(a);
    const sMs = (seconds) => seconds == null ? null : seconds * 1e3;
    const colW = (CARD_W - PAD * 2) / 3;
    if (!route) {
      stat(PAD, colW, row1Y, "timer", "\uC6B4\uB3D9 \uC2DC\uAC04", hm(sMs(g.durationS)), "", { color: CYAN });
      stat(PAD + colW, colW, row1Y, "local_fire_department", "\uC18C\uBAA8 \uCE7C\uB85C\uB9AC", whole(g.calories), "kcal");
      stat(PAD + colW * 2, colW, row1Y, "favorite", "\uD3C9\uADE0 \uC2EC\uBC15\uC218", whole(g.avgHeartRateBpm), "bpm");
    } else if (general) {
      stat(PAD, colW, row1Y, "conversion_path", "\uC774\uB3D9 \uAC70\uB9AC", km(g.distanceM ?? s.totalDistanceM), "km", { color: CYAN });
      stat(PAD + colW, colW, row1Y, "speed", "\uD3C9\uADE0 \uC18D\uB3C4", kmh(g.avgSpeedMps ?? s.averageSpeedMps), "km/h");
      stat(PAD + colW * 2, colW, row1Y, "landscape", "\uCD5C\uACE0 \uACE0\uB3C4", whole(s.highestElevationM), "m");
    } else {
      stat(PAD, colW, row1Y, "conversion_path", "\uD65C\uC8FC \uAC70\uB9AC", km(s.runDistanceM), "km", { color: CYAN });
      stat(PAD + colW, colW, row1Y, "speed", "\uCD5C\uACE0 \uC18D\uB3C4", kmh(s.maxSpeedMps), "km/h");
      stat(PAD + colW * 2, colW, row1Y, "landscape", "\uCD5C\uACE0 \uACE0\uB3C4", whole(s.highestElevationM), "m");
    }
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    for (const i of [1, 2]) {
      ctx.beginPath();
      ctx.moveTo(PAD + colW * i - 9, row1Y + 18);
      ctx.lineTo(PAD + colW * i - 9, row1Y + ROW1_H - 10);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(PAD, row2Y - 12);
    ctx.lineTo(CARD_W - PAD, row2Y - 12);
    ctx.stroke();
    const col4 = (CARD_W - PAD * 2) / 4;
    if (!route) {
      stat(PAD, col4, row2Y, "conversion_path", "\uAC70\uB9AC", km(g.distanceM), "km", { small: true });
      stat(PAD + col4, col4, row2Y, "monitor_heart", "\uCD5C\uB300 \uC2EC\uBC15\uC218", whole(g.maxHeartRateBpm), "bpm", { small: true });
      stat(PAD + col4 * 2, col4, row2Y, "speed", "\uD3C9\uADE0 \uC18D\uB3C4", kmh(g.avgSpeedMps), "km/h", { small: true });
      stat(PAD + col4 * 3, col4, row2Y, "flag", "\uB7A9", g.laps?.length ? g.laps.length : null, "\uD68C", { small: true });
    } else if (general) {
      stat(PAD, col4, row2Y, "timer", "\uC774\uB3D9 \uC2DC\uAC04", hm(sMs(g.movingDurationS) ?? s.movingMs), "", { small: true });
      stat(PAD + col4, col4, row2Y, "bolt", "\uCD5C\uACE0 \uC18D\uB3C4", kmh(g.maxSpeedMps ?? s.totalMaxSpeedMps), "km/h", { small: true });
      stat(PAD + col4 * 2, col4, row2Y, "trending_up", "\uB204\uC801 \uC0C1\uC2B9", whole(g.ascentM ?? s.totalAscentM), "m", { small: true });
      stat(PAD + col4 * 3, col4, row2Y, "schedule", "\uCD1D \uC2DC\uAC04", hm(sMs(g.durationS) ?? s.totalElapsedMs), "", { small: true });
    } else {
      stat(PAD, col4, row2Y, "downhill_skiing", "\uB77C\uC774\uB529", n0(s.rideCount), "\uD68C", { small: true });
      stat(PAD + col4, col4, row2Y, "gondola_lift", "\uB9AC\uD504\uD2B8", n0(s.liftCount), "\uD68C", { small: true, note: s.liftCountEstimated ? `\uCD94\uC815 ${s.liftCountEstimated}\uD68C \uD3EC\uD568` : "" });
      stat(PAD + col4 * 2, col4, row2Y, "hiking", "\uD558\uC774\uD06C\uC5C5", hm(s.ascentDurationMs), "", { small: true });
      stat(PAD + col4 * 3, col4, row2Y, "schedule", "\uCD1D \uC2DC\uAC04", hm(s.totalElapsedMs), "", { small: true });
    }
    for (const i of [1, 2, 3]) {
      ctx.beginPath();
      ctx.moveTo(PAD + col4 * i - 8, row2Y + 12);
      ctx.lineTo(PAD + col4 * i - 8, row2Y + ROW2_H - 10);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(PAD, row2Y + ROW2_H + 6);
    ctx.lineTo(CARD_W - PAD, row2Y + ROW2_H + 6);
    ctx.stroke();
    if (!route) {
      const px = PAD - 20, pwFull = CARD_W - PAD * 2 + 40;
      roundRect(ctx, px, panelY, pwFull, panelH, 24);
      ctx.fillStyle = "rgba(8, 16, 29, 0.68)";
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
      const typeKey = activityTypeKey(a);
      icon(ctx, activityTypeIcon(typeKey), px + 110, panelY + panelH / 2, 120, CYAN);
      ctx.font = font(48, 700);
      ctx.fillStyle = INK;
      ctx.fillText(ellipsize(ctx, tr(activityTypeLabel(typeKey)), pwFull - 260), px + 210, panelY + panelH / 2 - 6);
      ctx.font = font(28, 500);
      ctx.fillStyle = MUTED;
      ctx.fillText(ellipsize(ctx, tr("Garmin \uAE30\uB85D \xB7 GPS \uACBD\uB85C \uC5C6\uC74C"), pwFull - 260), px + 210, panelY + panelH / 2 + 44);
      footerMountains(ctx);
      photo?.close?.();
      if (timing) Object.assign(timing, { track: 0, profile: 0, compose: Math.round(now() - composeStart) });
      return canvas;
    }
    const gap = 24, pw = (CARD_W - PAD * 2 + 40 - gap) / 2, px0 = PAD - 20;
    for (const px of [px0, px0 + pw + gap]) {
      roundRect(ctx, px, panelY, pw, panelH, 24);
      ctx.fillStyle = "rgba(8, 16, 29, 0.68)";
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const TITLE_BAND = 72;
    const panelTitle = (text, x) => {
      ctx.save();
      ctx.font = font(30, 600);
      ctx.fillStyle = "#CBD5E1";
      ctx.textBaseline = "alphabetic";
      if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
      ctx.fillText(ellipsize(ctx, text, pw - 48), x + 24, panelY + 50);
      ctx.restore();
    };
    panelTitle("GPS ROUTE", px0);
    panelTitle("ELEVATION PROFILE", px0 + pw + gap);
    let t0 = now();
    const drewTrack = drawTrack(ctx, { x: px0 + 32, y: panelY + TITLE_BAND, w: pw - 64, h: panelH - TITLE_BAND - 28 }, a, data.bearing);
    trackMs = now() - t0;
    if (!drewTrack) {
      ctx.font = font(23, 400);
      ctx.fillStyle = MUTED;
      ctx.fillText(tr("\uD45C\uC2DC\uD560 GPS \uC88C\uD45C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4"), px0 + 24, panelY + 140);
    }
    const qx = px0 + pw + gap;
    t0 = now();
    const drewProfile = drawProfile(ctx, { x: qx + 24, y: panelY + TITLE_BAND, w: pw - 48, h: panelH - TITLE_BAND - 70 }, data.series, data.timeline);
    profileMs = now() - t0;
    if (!drewProfile) {
      ctx.font = font(23, 400);
      ctx.fillStyle = MUTED;
      ctx.fillText(tr("\uACE0\uB3C4 \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4"), qx + 24, panelY + 140);
    }
    if (n0(s.totalAscentM) != null) {
      const ay = panelY + panelH - 24;
      const label = tr("\u2197 \uC0C1\uC2B9\uACE0\uB3C4");
      ctx.font = font(24, 500);
      ctx.fillStyle = MUTED;
      ctx.fillText(label, qx + 24, ay);
      const vx = qx + 24 + ctx.measureText(label).width + 14;
      ctx.font = font(32, 700, "italic");
      ctx.fillStyle = CYAN;
      const num2 = String(whole(s.totalAscentM));
      ctx.fillText(num2, vx, ay);
      const ux = vx + ctx.measureText(num2).width + 6;
      ctx.font = font(18, 400, "italic");
      ctx.fillStyle = INK;
      ctx.fillText(trIn("unit", "m"), ux, ay);
    }
    footerMountains(ctx);
    photo?.close?.();
    if (timing) Object.assign(timing, {
      track: Math.round(trackMs),
      profile: Math.round(profileMs),
      compose: Math.round(now() - composeStart - trackMs - profileMs)
    });
    return canvas;
  }
  async function shareCardBlob(canvas) {
    if (canvas.convertToBlob) return canvas.convertToBlob({ type: "image/png" });
    return new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("PNG export failed")), "image/png"));
  }

  // dist/ride-on-activity.mjs
  var finiteOrNull = (value) => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
  var nonnegativeOrNull = (value) => {
    const number = finiteOrNull(value);
    return number !== null && number >= 0 ? number : null;
  };
  function convertRideOnRecording(recording, { name, finishedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
    if (!recording?.id || !Array.isArray(recording.points) || !recording.points.length) return null;
    const points = recording.points.map((point, index) => ({
      sourceIndex: index,
      sourceSegmentIndex: Number.isInteger(point.sourceSegmentIndex) && point.sourceSegmentIndex >= 0 ? point.sourceSegmentIndex : 0,
      lat: point.lat,
      lng: point.lng,
      time: point.time ?? null,
      elevationM: finiteOrNull(point.elevation ?? point.altitude),
      accuracyM: nonnegativeOrNull(point.accuracy),
      speedMps: nonnegativeOrNull(point.speed),
      heartRateBpm: null,
      distanceM: null
    }));
    const breaks = [];
    for (let index = 1; index < points.length; index++) {
      if (points[index].sourceSegmentIndex !== points[index - 1].sourceSegmentIndex) {
        breaks.push({ afterPointIndex: index - 1, kind: "RECORDING_PAUSE", time: points[index].time });
      }
    }
    return normalizeRideActivity({
      schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
      id: recording.id,
      ownerId: recording.ownerId ?? null,
      name: name || `RIDE ON ${recording.startedAt || points[0].time || ""}`.trim(),
      source: { format: "RIDE_ON", fingerprint: rideOnFingerprint(recording.id), fileName: null },
      startedAt: recording.startedAt ?? points[0].time,
      endedAt: finishedAt,
      regionId: recording.region ?? null,
      linkedRouteId: recording.id,
      tracks: [{ sourceTrackIndex: 0, points, breaks }],
      segments: []
    });
  }
  async function saveRideOnRecording(recording, details = {}, indexedDb = globalThis.indexedDB) {
    const activity = convertRideOnRecording(recording, details);
    return activity ? saveRideActivity(activity, indexedDb) : { status: "empty", activity: null };
  }

  // src/ride-analysis-runner.mjs
  var ANALYSIS_LIMITS = Object.freeze({ total: 3e4, "lift-match": 5e3, gps: 1e4, stats: 5e3, save: 1e4 });
  var RideAnalysisError = class extends Error {
    constructor(code, message) {
      super(message);
      this.name = "RideAnalysisError";
      this.code = code;
    }
  };
  var workerUrl = () => new URL("ride-analysis-worker.js", document.baseURI).href;
  var chain = Promise.resolve();
  var activeJob = null;
  function runAnalysisInWorker(input) {
    const run = chain.then(() => runJob(input));
    chain = run.catch(() => {
    });
    return run;
  }
  function cancelAnalysisJob(id) {
    if (activeJob && activeJob.id === id) activeJob.cancel();
  }
  function runJob({ id = null, activity = null }) {
    return new Promise((resolve, reject) => {
      const engine2 = globalThis.PowderlineMapEngine || null;
      let catalog = [];
      try {
        catalog = engine2?.regions?.() || [];
      } catch {
      }
      let worker = null, settled = false, stageTimer = null, saveTimer = null, regions = [], gpsOnly = false, approved = false;
      const saving = Boolean(id) && !activity;
      const cleanup = () => {
        clearTimeout(totalTimer);
        clearTimeout(stageTimer);
        clearTimeout(saveTimer);
        worker?.terminate();
        worker = null;
        if (activeJob?.id === id) activeJob = null;
      };
      const fail = (code, message) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new RideAnalysisError(code, message));
      };
      const done = (result) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(result);
      };
      activeJob = { id, cancel: () => {
        if (!approved) fail("CANCELLED", "analysis cancelled");
      } };
      const totalTimer = setTimeout(() => fail("TIMEOUT_TOTAL", `analysis exceeded ${ANALYSIS_LIMITS.total} ms`), ANALYSIS_LIMITS.total);
      const onStageTimeout = (stage) => {
        if (settled) return;
        if (stage === "lift-match" && !gpsOnly) {
          gpsOnly = true;
          worker?.terminate();
          worker = null;
          start({
            liftGeojson: null,
            liftReferenceStatus: "unavailable",
            liftReference: { regions: regions.map((region) => ({ id: region.id, label: region.label })), liftMatchTimedOut: true }
          });
          return;
        }
        fail(stage === "stats" ? "TIMEOUT_STATS" : "TIMEOUT_GPS", `${stage} exceeded ${ANALYSIS_LIMITS[stage]} ms`);
      };
      let summary = null;
      async function handle(data, current) {
        if (data?.type === "regions") {
          regions = Array.isArray(data.regions) ? data.regions : [];
          let reference;
          try {
            reference = await loadLiftData(regions, { loadSkiData: engine2?.skiData });
          } catch {
            reference = { liftGeojson: null, liftReferenceStatus: "unavailable", liftReference: null };
          }
          if (!settled && worker === current) current.postMessage({ type: "lifts", reference });
        } else if (data?.type === "stage") {
          clearTimeout(stageTimer);
          const limit = ANALYSIS_LIMITS[data.stage];
          if (limit) stageTimer = setTimeout(() => onStageTimeout(data.stage), limit);
        } else if (data?.type === "result") {
          if (!saving) {
            done({ segments: data.segments, summary: data.summary });
            return;
          }
          approved = true;
          clearTimeout(totalTimer);
          clearTimeout(stageTimer);
          saveTimer = setTimeout(() => fail("TIMEOUT_SAVE", `save exceeded ${ANALYSIS_LIMITS.save} ms`), ANALYSIS_LIMITS.save);
          summary = data.summary;
          current.postMessage({ type: "commit" });
        } else if (data?.type === "saved") {
          if (approved) done({ summary });
        } else if (data?.type === "save-error") {
          fail(data.missing ? "NOT_FOUND" : "SAVE_FAILED", data.message || "save failed");
        } else if (data?.type === "error") {
          fail("ANALYSIS_ERROR", data.message || "analysis error");
        }
      }
      function start(reference) {
        clearTimeout(stageTimer);
        let current;
        try {
          if (typeof Worker !== "function") throw new Error("Web Worker is not supported");
          current = new Worker(workerUrl());
        } catch (error) {
          fail("WORKER_UNAVAILABLE", String(error?.message || error));
          return;
        }
        worker = current;
        current.onmessage = ({ data }) => {
          if (!settled && worker === current) void handle(data, current);
        };
        current.onerror = (event) => {
          event?.preventDefault?.();
          if (worker === current) fail("WORKER_ERROR", event?.message || "worker error");
        };
        current.onmessageerror = () => {
          if (worker === current) fail("WORKER_ERROR", "worker message could not be read");
        };
        try {
          current.postMessage({ type: "start", id, activity, catalog, reference });
        } catch (error) {
          fail("WORKER_ERROR", String(error?.message || error));
        }
      }
      start(null);
    });
  }

  // src/ride-activity-map.mjs
  var LINE_SOURCE = "mr-ride-lines";
  var END_SOURCE = "mr-ride-ends";
  var CURSOR_SOURCE = "mr-ride-cursor";
  var onSelect = null;
  var map = null;
  var host = null;
  var ready = false;
  var parking = typeof document === "undefined" ? null : document.createDocumentFragment();
  var wanted = null;
  var appliedKey = null;
  var creations = 0;
  var lineCount = 0;
  var lineTypes = [];
  var cursorShown = false;
  var hiddenLayers = [];
  var engine = () => typeof window !== "undefined" ? window.PowderlineMapEngine : null;
  var gl = () => typeof window !== "undefined" ? window.mapboxgl : null;
  function available() {
    const lib = gl();
    if (!lib?.Map || !engine()) return false;
    try {
      return typeof lib.supported === "function" ? lib.supported() : true;
    } catch {
      return false;
    }
  }
  var stats = () => ({
    bearing: map ? Math.round(map.getBearing() * 10) / 10 : null,
    autoBearing: wanted?.bearing ?? null,
    instances: map ? 1 : 0,
    creations,
    ready,
    key: appliedKey,
    lines: lineCount,
    types: lineTypes,
    extras: wanted?.extras?.length ?? null,
    style: (() => {
      try {
        return map?.isStyleLoaded?.() ? map.getStyle()?.name || null : null;
      } catch {
        return null;
      }
    })(),
    hiddenLayers,
    cursorShown,
    slot: host?.parentNode?.dataset?.mapSlot || null
  });
  var colorMatch = () => ["match", ["get", "type"], ...Object.entries(SEGMENT_STYLE).flatMap(([type, style]) => [type, style.color]), "#38BDF8"];
  var empty = () => ({ type: "FeatureCollection", features: [] });
  function addLayers() {
    if (!map.getSource(LINE_SOURCE)) map.addSource(LINE_SOURCE, { type: "geojson", data: empty(), tolerance: 0.6 });
    if (!map.getSource(END_SOURCE)) map.addSource(END_SOURCE, { type: "geojson", data: empty() });
    if (!map.getSource(CURSOR_SOURCE)) map.addSource(CURSOR_SOURCE, { type: "geojson", data: empty() });
    const add = (layer) => {
      if (!map.getLayer(layer.id)) map.addLayer(layer);
    };
    add({
      id: "mr-ride-casing",
      type: "line",
      source: LINE_SOURCE,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#0A0F12", "line-width": 6, "line-opacity": 0.55 }
    });
    add({
      id: "mr-ride-line",
      type: "line",
      source: LINE_SOURCE,
      filter: ["!=", ["get", "estimated"], true],
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": colorMatch(), "line-width": 3.2 }
    });
    add({
      id: "mr-ride-est",
      type: "line",
      source: LINE_SOURCE,
      filter: ["==", ["get", "estimated"], true],
      paint: { "line-color": colorMatch(), "line-width": 3 }
    });
    add({ id: "mr-ride-hit", type: "line", source: LINE_SOURCE, paint: { "line-color": "#000", "line-opacity": 0, "line-width": 18 } });
    add({
      id: "mr-ride-end",
      type: "circle",
      source: END_SOURCE,
      paint: { "circle-radius": 5, "circle-color": ["get", "color"], "circle-stroke-color": "#0F1418", "circle-stroke-width": 2 }
    });
    add({
      id: "mr-ride-cursor",
      type: "circle",
      source: CURSOR_SOURCE,
      paint: { "circle-radius": 6, "circle-color": "#F8FAFC", "circle-stroke-color": "#0F1418", "circle-stroke-width": 2.5 }
    });
  }
  var lineFeature = (line) => ({
    type: "Feature",
    properties: { type: line.type, t0: line.t0 ?? null, t1: line.t1 ?? null, estimated: Boolean(line.estimated) },
    geometry: { type: "LineString", coordinates: line.coords }
  });
  function setLines() {
    const lines = [...wanted.route?.lines || [], ...wanted.range ? [] : wanted.extras || []];
    map.getSource(LINE_SOURCE)?.setData({ type: "FeatureCollection", features: lines.map(lineFeature) });
    lineCount = lines.length;
    lineTypes = [...new Set(lines.map((line) => line.type))];
  }
  function setExtras(activityId, extras) {
    if (!wanted || wanted.activity.id !== activityId) return;
    wanted.extras = extras;
    if (map && ready) setLines();
  }
  function setCursor(lngLat) {
    if (!map || !ready) return;
    cursorShown = Boolean(lngLat);
    map.getSource(CURSOR_SOURCE)?.setData(lngLat ? { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: lngLat } }] } : empty());
  }
  function setSelectHandler(handler) {
    onSelect = handler;
  }
  function camera() {
    if (!map) return null;
    const center = map.getCenter();
    return { center: [center.lng, center.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
  }
  function restoreCamera(view) {
    if (map && view) map.jumpTo({ ...view, duration: 0 });
  }
  function apply({ animate = false } = {}) {
    if (!map || !ready || !wanted) return;
    if (appliedKey !== wanted.key) {
      const route = routeFeatures(wanted.activity, { range: wanted.range });
      wanted.route = route;
      setLines();
      setCursor(null);
      map.getSource(END_SOURCE)?.setData(route ? { type: "FeatureCollection", features: [
        { type: "Feature", properties: { color: "#10B981" }, geometry: { type: "Point", coordinates: route.start } },
        { type: "Feature", properties: { color: "#38BDF8" }, geometry: { type: "Point", coordinates: route.end } }
      ] } : empty());
      appliedKey = wanted.key;
      wanted.bounds = route?.bounds || null;
      wanted.bearing = autoBearing(wanted.activity, wanted.range);
    }
    fit2({ animate });
  }
  function autoBearing(activity, range) {
    const calc = typeof window !== "undefined" ? window.PowderlineAutoBearing : null;
    if (!calc) return 0;
    const points = range ? (activity.tracks[range.trackIndex]?.points || []).slice(range.start, range.end + 1) : activity.tracks.flatMap((track) => track.points);
    return calc.elevationBearing(points)?.bearing ?? 0;
  }
  function fit2({ animate = false } = {}) {
    if (!map || !wanted?.bounds) return;
    map.resize();
    const [[west, south], [east, north]] = wanted.bounds;
    const box = host.getBoundingClientRect();
    const pad2 = Math.max(16, Math.min(40, Math.round(Math.min(box.width, box.height) * 0.12)));
    try {
      map.fitBounds([[west, south], [east, north]], { padding: pad2, pitch: 50, bearing: wanted.bearing ?? 0, maxZoom: 16, duration: animate ? 600 : 0 });
    } catch {
    }
  }
  function hideMapLiftsAndSlopes() {
    for (const layer of map.getStyle()?.layers || []) {
      if (layer.id.startsWith("mr-ride-")) continue;
      if (/ski-run|piste|aerialway|ski-lift|lift-|-lift/i.test(`${layer.id} ${layer["source-layer"] || ""}`)) {
        try {
          map.setLayoutProperty(layer.id, "visibility", "none");
          hiddenLayers.push(layer.id);
        } catch {
        }
      }
    }
    try {
      map.setConfigProperty("basemap", "showTransitLabels", false);
    } catch {
    }
  }
  function create(center) {
    creations++;
    host = document.createElement("div");
    host.className = "mr-map3d";
    map = new (gl()).Map({
      container: host,
      style: engine().style(),
      center,
      zoom: 12,
      pitch: 50,
      bearing: 0,
      maxPitch: 75,
      antialias: false,
      fadeDuration: 0,
      attributionControl: true,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2)
    });
    map.addControl(new (gl()).NavigationControl({ visualizePitch: true }), "top-right");
    map.on("style.load", () => {
      try {
        engine().applyTerrain(map);
      } catch {
      }
      hideMapLiftsAndSlopes();
      addLayers();
      map.on("click", "mr-ride-hit", (event) => {
        const feature = event.features?.[0];
        if (feature && onSelect) onSelect(feature.properties);
      });
      map.on("mouseenter", "mr-ride-hit", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "mr-ride-hit", () => {
        map.getCanvas().style.cursor = "";
      });
      ready = true;
      appliedKey = null;
      apply();
    });
  }
  function show(slot, activity, { range = null } = {}) {
    if (!slot || !activity || !available()) return false;
    const key = `${activity.id}:${activity.summary?.analysisVersion ?? 0}:${range ? `${range.trackIndex}/${range.start}-${range.end}` : "all"}`;
    const moved = host?.parentNode !== slot;
    if (!map) {
      const first = activity.tracks.flatMap((track) => track.points)[0];
      try {
        create(first ? [first.lng, first.lat] : [142.5, 43.3]);
      } catch (error) {
        console.warn("MY RIDE map unavailable:", error);
        destroy();
        return false;
      }
    }
    if (moved) slot.replaceChildren(host);
    const changed = wanted?.key !== key;
    wanted = changed ? { activity, range, key, extras: wanted?.activity?.id === activity.id ? wanted.extras : null } : wanted;
    if (ready) changed ? apply() : moved ? fit2() : map.resize();
    return true;
  }
  function park() {
    if (!host || !parking) return;
    try {
      map?.stop();
    } catch {
    }
    parking.appendChild(host);
  }
  function destroy() {
    try {
      map?.remove();
    } catch {
    }
    map = null;
    host = null;
    ready = false;
    wanted = null;
    appliedKey = null;
  }

  // src/ride-garmin.mjs
  var listeners = /* @__PURE__ */ new Set();
  var CALLBACK_ORIGIN = "https://lxfsvhwibiaspnaduhri.supabase.co";
  var garmin = {
    status: "disconnected",
    notice: null,
    userId: null,
    permission: null,
    reauthRequired: false,
    stored: 0,
    waiting: 0,
    syncing: false
  };
  var importer = null;
  var syncRun = null;
  var activePopup = null;
  var waitTimer = null;
  var generation = 0;
  var accountEpoch = 0;
  var pendingReturn = null;
  var returnWait = null;
  var GARMIN_STATUS = Object.freeze({
    DISCONNECTED: "disconnected",
    CONNECTING: "connecting",
    CONNECTED: "connected",
    FAILED: "failed",
    DISCONNECTING: "disconnecting"
  });
  function set(patch) {
    Object.assign(garmin, patch);
    listeners.forEach((fn) => fn(garmin));
  }
  function userId() {
    try {
      return window.PowderlineAccount?.userId?.() || null;
    } catch {
      return null;
    }
  }
  function invoke(name, body) {
    const call = window.PowderlineAccount?.invokeGarmin;
    if (!call || !userId()) throw new Error("Garmin requires an online POWDERLINE sign-in");
    return call(name, body);
  }
  function resetIfUserChanged() {
    const current = userId();
    if (current !== garmin.userId) {
      const previous = garmin.userId;
      if (previous) {
        try {
          localStorage.removeItem(`${MEMORY_KEY}.${previous}`);
        } catch {
        }
        claimedThisSession.delete(previous);
        pendingReturn = null;
        activePopup = null;
        appAttempt = null;
        lastNativeReturn = null;
        ignoreOrphanNativeReturn = true;
        clearTimeout(resumeTimer);
      }
      accountEpoch++;
      generation++;
      clearTimeout(waitTimer);
      syncRun = null;
      set({
        status: GARMIN_STATUS.DISCONNECTED,
        notice: null,
        userId: current,
        permission: null,
        reauthRequired: false,
        stored: 0,
        waiting: 0,
        syncing: false
      });
    }
  }
  function garminState() {
    resetIfUserChanged();
    return garmin;
  }
  function nativeApp() {
    try {
      return Boolean(window.Capacitor?.isNativePlatform?.());
    } catch {
      return false;
    }
  }
  function onGarminChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }
  async function refreshGarminConnection() {
    resetIfUserChanged();
    if (!garmin.userId || garmin.status === GARMIN_STATUS.CONNECTING || garmin.status === GARMIN_STATUS.DISCONNECTING) return;
    const request = ++generation, owner = garmin.userId;
    try {
      const { data, error } = await invoke("garmin-status");
      if (error || typeof data?.connected !== "boolean") throw new Error("Status unavailable");
      if (request !== generation || owner !== userId()) return;
      if (!data.connected) return set({
        status: GARMIN_STATUS.DISCONNECTED,
        notice: null,
        permission: null,
        reauthRequired: false,
        stored: 0,
        waiting: 0
      });
      const permission = ["granted", "denied", "unknown"].includes(data.permission) ? data.permission : null;
      const reauthRequired = data.reauthRequired === true;
      set({
        status: GARMIN_STATUS.CONNECTED,
        permission,
        reauthRequired,
        stored: Number(data.stored) || 0,
        waiting: Number(data.waiting) || 0,
        notice: connectionNotice(permission, reauthRequired)
      });
      if (!reauthRequired && permission === "granted") void claimOwnGarminRecords().finally(() => {
        void syncGarminActivities();
      });
      else void claimOwnGarminRecords();
    } catch {
      if (request === generation && owner === userId()) set({ status: GARMIN_STATUS.FAILED, notice: "Garmin \uC5F0\uACB0 \uC0C1\uD0DC\uB97C \uD655\uC778\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4." });
    }
  }
  if (typeof window !== "undefined") window.addEventListener("message", (event) => {
    if (event.origin !== CALLBACK_ORIGIN || event.data?.type !== "powderline:garmin-oauth") return;
    if (garmin.status !== GARMIN_STATUS.CONNECTING) return;
    clearTimeout(waitTimer);
    activePopup = null;
    if (event.data.connected === true) {
      set({ status: GARMIN_STATUS.DISCONNECTED, notice: null });
      void refreshGarminConnection();
    } else {
      set({ status: GARMIN_STATUS.FAILED, notice: "Garmin Connect \uC5F0\uACB0\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
    }
  });
  async function connectGarmin() {
    resetIfUserChanged();
    if (!garmin.userId) return set({ status: GARMIN_STATUS.FAILED, notice: "Garmin \uC5F0\uACB0\uC740 \uB85C\uADF8\uC778 \uD6C4 \uC774\uC6A9\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." });
    if (garmin.status === GARMIN_STATUS.CONNECTING || garmin.status === GARMIN_STATUS.DISCONNECTING) return;
    const request = ++generation, owner = garmin.userId;
    const native = nativeApp();
    const authTab = native ? window.Capacitor?.Plugins?.GarminAuthTab : null;
    set({ status: GARMIN_STATUS.CONNECTING, notice: null });
    try {
      if (native) {
        if (!authTab?.checkSupport || !authTab?.open || !authTab?.addListener) throw new Error("UNSUPPORTED_BROWSER");
        registerAppHooks();
        if (!authTabListenerReady) throw new Error("NATIVE_BRIDGE_UNAVAILABLE");
        await authTabListenerReady;
        const support = await authTab.checkSupport();
        if (!support?.authTabSupported || !support?.ephemeralSupported) throw new Error("UNSUPPORTED_BROWSER");
        if (request !== generation || owner !== userId()) return;
      }
      const { data, error } = await invoke("garmin-oauth-start", native ? { appReturn: "android-deep-link-v1" } : {});
      if (error || typeof data?.authorizationUrl !== "string") throw new Error("OAuth start unavailable");
      const destination = new URL(data.authorizationUrl);
      if (destination.origin !== "https://connect.garmin.com" || destination.pathname !== "/oauth2Confirm") {
        throw new Error("Unexpected Garmin authorization URL");
      }
      if (request !== generation || owner !== userId()) return;
      if (!native) {
        window.location.assign(destination.href);
        return;
      }
      appAttempt = { request, owner, left: false, privateTab: true };
      lastNativeReturn = null;
      ignoreOrphanNativeReturn = false;
      await authTab.open({ url: destination.href });
      waitTimer = setTimeout(() => {
        if (request !== generation || garmin.status !== GARMIN_STATUS.CONNECTING) return;
        appAttempt = null;
        set({ status: GARMIN_STATUS.FAILED, notice: "Garmin \uC5F0\uACB0 \uC2DC\uAC04\uC774 \uCD08\uACFC\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
      }, 11 * 60 * 1e3);
    } catch (error) {
      appAttempt = null;
      if (error?.code === "UNSUPPORTED_BROWSER" || error?.message === "UNSUPPORTED_BROWSER") {
        if (request === generation && owner === userId()) set({
          status: GARMIN_STATUS.FAILED,
          notice: "\uBE44\uACF5\uAC1C Garmin \uC778\uC99D \uD0ED\uC744 \uC9C0\uC6D0\uD558\uB294 \uBE0C\uB77C\uC6B0\uC800\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4. Chrome\uC744 \uC124\uCE58\uD558\uAC70\uB098 \uCD5C\uC2E0 \uBC84\uC804\uC73C\uB85C \uC5C5\uB370\uC774\uD2B8\uD55C \uB4A4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694."
        });
        return;
      }
      if (request === generation && owner === userId()) set({ status: GARMIN_STATUS.FAILED, notice: "Garmin Connect \uC5F0\uACB0\uC744 \uC2DC\uC791\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4." });
    }
  }
  async function disconnectGarmin() {
    resetIfUserChanged();
    if (garmin.status !== GARMIN_STATUS.CONNECTED) return;
    const request = ++generation, owner = garmin.userId;
    set({ status: GARMIN_STATUS.DISCONNECTING, notice: null });
    try {
      const { data, error } = await invoke("garmin-disconnect");
      if (error || data?.connected !== false) throw new Error("Disconnect unavailable");
      if (request === generation && owner === userId()) set({ status: GARMIN_STATUS.DISCONNECTED, notice: "Garmin Connect \uC5F0\uACB0\uC744 \uD574\uC81C\uD588\uC2B5\uB2C8\uB2E4." });
    } catch {
      if (request === generation && owner === userId()) set({ status: GARMIN_STATUS.CONNECTED, notice: "Garmin Connect \uC5F0\uACB0\uC744 \uD574\uC81C\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
    }
  }
  async function syncGarminNow() {
    resetIfUserChanged();
    if (garmin.status !== GARMIN_STATUS.CONNECTED) return { ok: false };
    if (garmin.reauthRequired || garmin.permission !== "granted") {
      set({ notice: connectionNotice(garmin.permission, garmin.reauthRequired) });
      return { ok: false };
    }
    const owner = garmin.userId;
    const epoch = accountEpoch;
    const result = await syncGarminActivities();
    if (owner !== userId() || epoch !== accountEpoch) return { ok: false };
    if (result?.error) return { ok: false };
    if (!result?.counts || !resultNotice(result.counts)) set({ notice: "\uC0C8\uB85C \uAC00\uC838\uC62C Garmin \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4." });
    return { ok: true };
  }
  var RETURN_NOTICES = {
    denied: "Garmin Connect \uC5F0\uACB0\uC774 \uCDE8\uC18C\uB418\uC5C8\uC2B5\uB2C8\uB2E4.",
    permission: "Garmin \uD65C\uB3D9 \uB370\uC774\uD130 \uACF5\uC720 \uAD8C\uD55C\uC774 \uD544\uC694\uD569\uB2C8\uB2E4. \uB2E4\uC2DC \uC5F0\uACB0\uD574 \uC8FC\uC138\uC694."
  };
  function parseGarminReturn(params) {
    const result = params.get("garmin");
    if (result !== "connected" && result !== "failed") return null;
    const reason = params.get("reason") || "";
    return { result, reason: /^[a-z_]{1,32}$/.test(reason) ? reason : "" };
  }
  function readGarminReturn() {
    if (typeof window === "undefined" || !window.location?.search) return null;
    const url = new URL(window.location.href);
    const returned = parseGarminReturn(url.searchParams);
    if (!returned) return null;
    url.searchParams.delete("garmin");
    url.searchParams.delete("reason");
    try {
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    } catch {
    }
    return returned;
  }
  async function settleGarminReturn() {
    const returned = pendingReturn;
    if (!returned || !userId()) return false;
    const owner = userId();
    pendingReturn = null;
    resetIfUserChanged();
    const epoch = accountEpoch;
    if (garmin.status === GARMIN_STATUS.CONNECTING) {
      generation++;
      clearTimeout(waitTimer);
      set({ status: GARMIN_STATUS.DISCONNECTED, notice: null });
    }
    await refreshGarminConnection();
    if (owner !== userId() || epoch !== accountEpoch) return false;
    if (garmin.status === GARMIN_STATUS.CONNECTED) return true;
    if (garmin.status === GARMIN_STATUS.FAILED && returned.result !== "failed") return true;
    if (returned.result === "failed") {
      set({ status: GARMIN_STATUS.FAILED, notice: RETURN_NOTICES[returned.reason] || "Garmin Connect \uC5F0\uACB0\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
    } else if (returned.result === "unconfirmed") {
      set({ status: GARMIN_STATUS.DISCONNECTED, notice: "Garmin \uC778\uC99D\uC774 \uC644\uB8CC\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC5F0\uACB0\uD574 \uC8FC\uC138\uC694." });
    }
    return true;
  }
  function consumeGarminReturn() {
    if (!pendingReturn) return Promise.resolve(false);
    if (!returnWait) returnWait = new Promise((resolve) => {
      const started = Date.now();
      const tick = () => {
        if (userId()) {
          settleGarminReturn().then(resolve, () => resolve(false));
          return;
        }
        if (Date.now() - started > 2e4) {
          pendingReturn = null;
          resolve(false);
          return;
        }
        setTimeout(tick, 300);
      };
      tick();
    }).finally(() => {
      returnWait = null;
    });
    return returnWait;
  }
  var appAttempt = null;
  var resumeTimer = null;
  var lastNativeReturn = null;
  var ignoreOrphanNativeReturn = false;
  var APP_RETURN = /^com\.powderline\.hokkaido:\/\/garmin\/?(?:\?([^#]*))?(?:#.*)?$/i;
  function endAppAttempt(returned) {
    appAttempt = null;
    clearTimeout(resumeTimer);
    if (pendingReturn || returnWait) return;
    pendingReturn = returned;
    void consumeGarminReturn();
  }
  function handleAppUrl(href) {
    const match = typeof href === "string" ? APP_RETURN.exec(href) : null;
    const returned = match ? parseGarminReturn(new URLSearchParams(match[1] || "")) : null;
    if (!returned || href === lastNativeReturn) return;
    if (ignoreOrphanNativeReturn && !appAttempt) return;
    if (appAttempt && appAttempt.owner !== userId()) return;
    lastNativeReturn = href;
    endAppAttempt(returned);
  }
  function handleAppState(isActive) {
    if (!appAttempt || garmin.status !== GARMIN_STATUS.CONNECTING) return;
    if (appAttempt.privateTab) return;
    if (!isActive) {
      appAttempt.left = true;
      clearTimeout(resumeTimer);
      return;
    }
    if (!appAttempt.left) return;
    clearTimeout(resumeTimer);
    const attempt = appAttempt;
    resumeTimer = setTimeout(() => {
      if (appAttempt === attempt) endAppAttempt({ result: "unconfirmed", reason: "" });
    }, 1500);
  }
  var appHooks = false;
  var authTabListenerReady = null;
  function registerAppHooks() {
    if (appHooks || !nativeApp()) return;
    const app = window.Capacitor?.Plugins?.App;
    if (!app?.addListener) return;
    appHooks = true;
    try {
      app.addListener("appUrlOpen", (event) => handleAppUrl(event?.url));
      app.addListener("appStateChange", (state2) => handleAppState(state2?.isActive === true));
      const authTab = window.Capacitor?.Plugins?.GarminAuthTab;
      authTabListenerReady = authTab?.addListener?.("authResult", (event) => {
        if (event?.url) handleAppUrl(event.url);
        else if (event?.cancelled && appAttempt && appAttempt.owner === userId()) {
          endAppAttempt({ result: "unconfirmed", reason: "" });
        }
      }) || Promise.resolve(null);
      Promise.resolve(app.getLaunchUrl?.()).then((launch) => handleAppUrl(launch?.url), () => {
      });
    } catch (error) {
      appHooks = false;
      console.warn("Garmin app return listeners unavailable:", error?.name || "unknown");
    }
  }
  if (typeof window !== "undefined") {
    pendingReturn = readGarminReturn();
    registerAppHooks();
    window.addEventListener("powderline:accountchange", () => {
      const previous = garmin.userId;
      resetIfUserChanged();
      if (garmin.userId && garmin.userId !== previous) void refreshGarminConnection();
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted && garmin.status === GARMIN_STATUS.CONNECTING && !activePopup) {
        generation++;
        clearTimeout(waitTimer);
        set({ status: GARMIN_STATUS.DISCONNECTED, notice: null });
        void refreshGarminConnection();
      }
    });
  }
  function connectionNotice(permission, reauthRequired) {
    if (reauthRequired) return "Garmin \uC5F0\uACB0\uC774 \uB9CC\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uC5F0\uACB0\uC744 \uD574\uC81C\uD55C \uB4A4 \uB2E4\uC2DC \uC5F0\uACB0\uD574 \uC8FC\uC138\uC694.";
    if (permission === "denied") return "Garmin Connect\uC5D0\uC11C POWDERLINE\uC758 \uD65C\uB3D9 \uB370\uC774\uD130 \uACF5\uC720\uB97C \uD5C8\uC6A9\uD574 \uC8FC\uC138\uC694.";
    if (permission === "unknown") return "Garmin \uD65C\uB3D9 \uACF5\uC720 \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uACE0 \uC788\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uD655\uC778\uD569\uB2C8\uB2E4.";
    return null;
  }
  function setGarminImporter(fns) {
    importer = fns && typeof fns.file === "function" && typeof fns.summary === "function" ? fns : null;
  }
  var claimedThisSession = /* @__PURE__ */ new Set();
  async function claimOwnGarminRecords() {
    const owner = garmin.userId;
    const epoch = accountEpoch;
    if (!owner || claimedThisSession.has(owner) || closedAccounts.has(owner) || typeof importer?.unowned !== "function" || typeof importer?.claim !== "function") return;
    claimedThisSession.add(owner);
    try {
      const unowned = await importer.unowned();
      if (!Array.isArray(unowned) || !unowned.length || owner !== userId() || epoch !== accountEpoch) return;
      const owned = /* @__PURE__ */ new Set();
      const keys = [...new Set(unowned.map((item) => item.activityKey))];
      for (let i = 0; i < keys.length; i += 500) {
        const data = await garminCall({ action: "owned", keys: keys.slice(i, i + 500) });
        if (owner !== userId() || epoch !== accountEpoch) return;
        for (const key of Array.isArray(data?.keys) ? data.keys : []) owned.add(key);
      }
      const ids = unowned.filter((item) => owned.has(item.activityKey)).map((item) => item.id);
      if (ids.length && owner === userId() && epoch === accountEpoch) await importer.claim(ids, owner);
    } catch (error) {
      console.warn("Garmin record owner check skipped:", error?.name || "unknown");
    }
  }
  var closedAccounts = /* @__PURE__ */ new Set();
  function closeGarminAccount(uid) {
    if (!uid) return;
    closedAccounts.add(uid);
    if (garmin.userId === uid) {
      generation++;
      clearTimeout(waitTimer);
    }
    try {
      localStorage.removeItem(`${MEMORY_KEY}.${uid}`);
    } catch {
    }
  }
  async function garminCall(body) {
    const { data, error } = await invoke("garmin-activities", body);
    if (error) throw new Error("Garmin activities unavailable");
    return data;
  }
  var MEMORY_KEY = "powderline.garminImport.v1";
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(MEMORY_KEY);
  } catch {
  }
  var MEMORY_DAYS = 100;
  var RETRY_UNREADABLE_MS = 24 * 3600 * 1e3;
  var MAX_UNREADABLE = 3;
  var RETRY_FAILED_MS = 30 * 60 * 1e3;
  function readMemory(owner) {
    try {
      const memory = JSON.parse(localStorage.getItem(`${MEMORY_KEY}.${owner}`) || "{}");
      const cutoff = Date.now() - MEMORY_DAYS * 864e5;
      for (const [id, entry] of Object.entries(memory)) if (!(entry?.t > cutoff)) delete memory[id];
      return memory;
    } catch {
      return {};
    }
  }
  function writeMemory(owner, memory) {
    if (!owner || closedAccounts.has(owner) || owner !== userId()) return;
    try {
      localStorage.setItem(`${MEMORY_KEY}.${owner}`, JSON.stringify(memory));
    } catch {
    }
  }
  function dueOnThisDevice(entry) {
    if (!entry) return true;
    if (entry.o === "unreadable") return entry.n < MAX_UNREADABLE && Date.now() - entry.t >= RETRY_UNREADABLE_MS;
    if (entry.o === "failed") return Date.now() - entry.t >= RETRY_FAILED_MS;
    return true;
  }
  async function importOne(item, owner) {
    const link = await garminCall({ action: "file", id: item.id });
    if (typeof link?.url !== "string" || typeof link?.fileName !== "string") throw new Error("Garmin file unavailable");
    const response = await fetch(link.url, { cache: "no-store" });
    if (!response.ok) throw new Error("Garmin file download failed");
    const file = new File([await response.blob()], link.fileName, { type: "application/octet-stream" });
    return await importer.file(file, item, owner);
  }
  function resultNotice(counts) {
    const parts = [];
    if (counts.imported) parts.push({ text: "\uD65C\uB3D9 {0}\uAC1C\uB97C \uAC00\uC838\uC654\uC2B5\uB2C8\uB2E4.", values: [counts.imported] });
    if (counts.updated) parts.push({ text: "\uAE30\uB85D {0}\uAC1C\uC5D0 Garmin \uC0C1\uC138 \uB370\uC774\uD130\uB97C \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4.", values: [counts.updated] });
    if (counts.unreadable) parts.push({ text: "\uD65C\uB3D9 \uD30C\uC77C {0}\uAC1C\uB97C \uC77D\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.", values: [counts.unreadable] });
    if (counts.duplicate) parts.push({ text: "\uC774\uBBF8 \uAC00\uC838\uC628 \uD65C\uB3D9 {0}\uAC1C\uB294 \uAC74\uB108\uB6F0\uC5C8\uC2B5\uB2C8\uB2E4.", values: [counts.duplicate] });
    if (counts.failed) parts.push({ text: "\uD65C\uB3D9 {0}\uAC1C\uB97C \uAC00\uC838\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC74C\uC5D0 \uB2E4\uC2DC \uC2DC\uB3C4\uD569\uB2C8\uB2E4.", values: [counts.failed] });
    return parts.length ? parts : null;
  }
  function syncGarminActivities() {
    if (syncRun) return syncRun;
    if (!importer || garmin.status !== GARMIN_STATUS.CONNECTED || garmin.permission !== "granted" || garmin.reauthRequired || !garmin.userId || closedAccounts.has(garmin.userId)) {
      return Promise.resolve({ imported: 0, skipped: true });
    }
    const owner = garmin.userId;
    const epoch = accountEpoch;
    const run = (async () => {
      const counts = { imported: 0, updated: 0, duplicate: 0, unreadable: 0, failed: 0 };
      set({ syncing: true });
      try {
        const data = await garminCall({ action: "list" });
        if (owner !== userId() || epoch !== accountEpoch) return { imported: 0, skipped: true };
        const memory = readMemory(owner);
        const all = Array.isArray(data?.items) ? data.items : [];
        for (const item of all.filter((entry) => [
          "awaiting_file",
          "pending_download",
          "downloading",
          "failed",
          "imported",
          "duplicate",
          "skipped"
        ].includes(entry?.status))) {
          if (owner !== userId() || epoch !== accountEpoch) break;
          try {
            const outcome = await importer.summary(item, owner);
            if (outcome === "imported" || outcome === "updated") counts[outcome]++;
          } catch (error) {
            console.warn("Garmin summary deferred:", error?.name || "unknown");
          }
        }
        const items = all.filter((item) => item?.status === "stored" || item?.status === "import_failed" && item.retryDue === true).filter((item) => dueOnThisDevice(memory[item.id]));
        for (const item of items) {
          if (owner !== userId() || epoch !== accountEpoch) break;
          try {
            const { result, reason = null } = await importOne(item, owner);
            if (owner !== userId() || epoch !== accountEpoch) break;
            if (result === "imported" || result === "updated" || result === "duplicate") {
              await garminCall({ action: "complete", id: item.id, result: result === "duplicate" ? "duplicate" : "imported" });
              delete memory[item.id];
            } else {
              await garminCall({ action: "report", id: item.id, outcome: result, reason }).catch(() => {
              });
              memory[item.id] = { o: result, r: reason, t: Date.now(), n: (memory[item.id]?.n || 0) + 1 };
            }
            counts[result] = (counts[result] || 0) + 1;
          } catch (error) {
            counts.failed++;
            memory[item.id] = { o: "failed", r: "transient", t: Date.now(), n: (memory[item.id]?.n || 0) + 1 };
            console.warn("Garmin import deferred:", error?.code || error?.name || "unknown");
          }
        }
        if (epoch === accountEpoch) writeMemory(owner, memory);
        if (owner === userId() && epoch === accountEpoch) {
          set({
            syncing: false,
            stored: Math.max(0, garmin.stored - counts.imported - counts.updated - counts.duplicate),
            notice: resultNotice(counts) || connectionNotice(garmin.permission, garmin.reauthRequired)
          });
        }
      } catch {
        if (owner === userId() && epoch === accountEpoch) set({ syncing: false, notice: "Garmin \uD65C\uB3D9 \uBAA9\uB85D\uC744 \uD655\uC778\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4." });
        counts.error = true;
      } finally {
        if (owner === userId() && epoch === accountEpoch && garmin.syncing) set({ syncing: false });
        if (syncRun === run) syncRun = null;
      }
      return { imported: counts.imported, counts, error: Boolean(counts.error) };
    })();
    syncRun = run;
    return syncRun;
  }

  // src/ride-activity-gpx.mjs
  var SPLIT_KINDS_IGNORED2 = /* @__PURE__ */ new Set(["LAP"]);
  var xml = (value) => String(value).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]);
  var finite2 = (value) => value != null && value !== "" && Number.isFinite(Number(value));
  function isoTime(value) {
    if (value == null || value === "") return null;
    const date = new Date(typeof value === "number" || /^\d+$/.test(String(value)) ? Number(value) : value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  function splitPoints(track) {
    const after = /* @__PURE__ */ new Set();
    for (const b of track.breaks || []) {
      if (!SPLIT_KINDS_IGNORED2.has(b?.kind) && Number.isInteger(b?.afterPointIndex)) after.add(b.afterPointIndex);
    }
    return after;
  }
  function trkpt(p) {
    const ele = finite2(p.elevationM) ? `<ele>${Number(p.elevationM).toFixed(1)}</ele>` : "";
    const time = isoTime(p.time);
    return `      <trkpt lat="${Number(p.lat).toFixed(7)}" lon="${Number(p.lng).toFixed(7)}">${ele}${time ? `<time>${time}</time>` : ""}</trkpt>`;
  }
  function rideActivityToGpx(activity, { title } = {}) {
    const name = title || activity?.name || "POWDERLINE ride";
    const tracks = [];
    for (const track of activity?.tracks || []) {
      const points = track.points || [];
      const after = splitPoints(track);
      const segments = [];
      let current = [];
      points.forEach((p, index) => {
        if (finite2(p?.lat) && finite2(p?.lng)) current.push(trkpt(p));
        if (after.has(index) && current.length) {
          segments.push(current);
          current = [];
        }
      });
      if (current.length) segments.push(current);
      if (segments.length) tracks.push(segments);
    }
    if (!tracks.length) return null;
    const startTime = isoTime(activity.startedAt) || isoTime(activity.tracks?.[0]?.points?.find((p) => p.time)?.time);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<gpx version="1.1" creator="POWDERLINE" xmlns="http://www.topografix.com/GPX/1/1">',
      `  <metadata><name>${xml(name)}</name>${startTime ? `<time>${startTime}</time>` : ""}</metadata>`,
      ...tracks.map((segments) => [
        "  <trk>",
        `    <name>${xml(name)}</name>`,
        ...segments.map((seg) => ["    <trkseg>", ...seg, "    </trkseg>"].join("\n")),
        "  </trk>"
      ].join("\n")),
      "</gpx>",
      ""
    ].join("\n");
  }
  function rideGpxFileName(title, date) {
    const safe = String(title || "POWDERLINE").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 80) || "POWDERLINE";
    const d = date ? new Date(date) : null;
    const day = d && !Number.isNaN(d.getTime()) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "";
    return `${safe}${day ? `_${day}` : ""}.gpx`;
  }

  // src/ride-activity-entry.mjs
  var needsAnalysis = (activity) => Boolean(activity) && activity.analysisState !== "NO_GPS" && !(activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION && activity.summary.liftReferenceStatus !== "unavailable" && !(activity.summary.liftReferenceStatus === "outside_known_regions" && resortOf(activity)) && !activity.segments.some((segment) => segment.type === "LIFT" && !segment.liftId && segment.method !== GPS_LIFT_METHOD));
  var ANALYSIS_RUNS_KEY = "powderline.myRideAnalysis.v1";
  var MAX_AUTO_ATTEMPTS = 3;
  var closedOwners2 = /* @__PURE__ */ new Set();
  var analysisRunsKey = () => {
    const uid = currentUserId();
    return uid && !closedOwners2.has(uid) ? `${ANALYSIS_RUNS_KEY}.${uid}` : null;
  };
  function analysisRuns() {
    const key = analysisRunsKey();
    if (!key) return {};
    try {
      const runs = JSON.parse(localStorage.getItem(key) || "{}");
      return runs && typeof runs === "object" ? runs : {};
    } catch {
      return {};
    }
  }
  function setAnalysisRun(id, run) {
    const key = analysisRunsKey();
    if (!key) return;
    try {
      const runs = analysisRuns();
      if (run) runs[id] = run;
      else delete runs[id];
      localStorage.setItem(key, JSON.stringify(runs));
    } catch {
    }
  }
  var analysisRun = (id) => {
    const run = analysisRuns()[id];
    return run?.v === RIDE_ANALYSIS_VERSION ? run : null;
  };
  var analysisFailedNow = /* @__PURE__ */ new Set();
  var analysisGaveUp = (id) => {
    const run = analysisRun(id);
    return analysisFailedNow.has(id) || Boolean(run && (run.failed || run.n >= MAX_AUTO_ATTEMPTS));
  };
  var liftRetriesUsedUp = (activity) => activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION && activity.summary.liftReferenceStatus === "unavailable" && (analysisRun(activity.id)?.liftTries || 0) >= MAX_AUTO_ATTEMPTS;
  var analysisQueue = [];
  var analysisQueued = /* @__PURE__ */ new Set();
  var analysisTried = /* @__PURE__ */ new Set();
  var analysisPumping = false;
  function analysisStatus(activity) {
    if (!needsAnalysis(activity) || activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION) return "done";
    if (analysisQueued.has(activity.id)) return "running";
    if (analysisGaveUp(activity.id)) return "failed";
    return "pending";
  }
  async function analyzeLocally(id) {
    const previous = analysisRun(id);
    const attempts = (previous?.n || 0) + 1;
    const liftTries = previous?.liftTries || 0;
    setAnalysisRun(id, { v: RIDE_ANALYSIS_VERSION, n: attempts, failed: false, ...liftTries ? { liftTries } : {} });
    try {
      const updated = await runAnalysisInWorker({ id });
      analysisFailedNow.delete(id);
      if (updated?.summary?.liftReferenceStatus === "unavailable") setAnalysisRun(id, { v: RIDE_ANALYSIS_VERSION, n: 0, failed: false, liftTries: liftTries + 1 });
      else setAnalysisRun(id, null);
      return updated;
    } catch (error) {
      if (error?.code === "CANCELLED" || error?.code === "NOT_FOUND") {
        setAnalysisRun(id, null);
        return null;
      }
      let exists = true;
      try {
        exists = Boolean(await getRideActivity(id));
      } catch {
      }
      if (!exists) {
        setAnalysisRun(id, null);
        return null;
      }
      console.warn("RideActivity analysis failed:", error);
      analysisFailedNow.add(id);
      setAnalysisRun(id, { v: RIDE_ANALYSIS_VERSION, n: attempts, failed: true });
      return null;
    }
  }
  var whenIdle = () => new Promise((resolve) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => resolve(), { timeout: 2e3 });
    else setTimeout(resolve, 300);
  });
  var analysisOwner = /* @__PURE__ */ new Map();
  function queueAnalysis(activity, { manual = false } = {}) {
    if (!activity?.id || !needsAnalysis(activity) || analysisQueued.has(activity.id)) return;
    if (!activity.ownerId || activity.ownerId !== currentUserId()) return;
    if (!manual && (analysisTried.has(activity.id) || analysisGaveUp(activity.id) || liftRetriesUsedUp(activity))) return;
    analysisTried.add(activity.id);
    analysisQueued.add(activity.id);
    analysisOwner.set(activity.id, activity.ownerId);
    analysisQueue.push(activity.id);
    void pumpAnalysis();
  }
  async function pumpAnalysis() {
    if (analysisPumping) return;
    analysisPumping = true;
    try {
      while (analysisQueue.length) {
        const id = analysisQueue.shift();
        await whenIdle();
        try {
          if (analysisOwner.get(id) === currentUserId()) await analyzeLocally(id);
        } finally {
          analysisQueued.delete(id);
          analysisOwner.delete(id);
          state.activities = null;
          if (screen && !screen.hidden && (state.view === "list" || state.detailId === id)) void render({ focus: false });
        }
      }
    } finally {
      analysisPumping = false;
    }
  }
  function retryAnalysis(id) {
    analysisFailedNow.delete(id);
    setAnalysisRun(id, null);
    void getOwnedRideActivity(id, currentUserId()).then((activity) => {
      queueAnalysis(activity, { manual: true });
      if (screen && !screen.hidden) void render({ focus: false });
    });
  }
  function pruneAnalysisRuns(activities) {
    const key = analysisRunsKey();
    if (!key) return;
    const byId = new Map(activities.map((activity) => [activity.id, activity]));
    const runs = analysisRuns();
    let changed = false;
    for (const [id, run] of Object.entries(runs)) {
      if (analysisQueued.has(id)) continue;
      const activity = byId.get(id);
      if (activity && run?.v === RIDE_ANALYSIS_VERSION && needsAnalysis(activity)) continue;
      delete runs[id];
      changed = true;
    }
    if (!changed) return;
    try {
      localStorage.setItem(key, JSON.stringify(runs));
    } catch {
    }
  }
  var resumeTries = 0;
  function resumePendingAnalyses() {
    if (!globalThis.PowderlineMapEngine) {
      if (++resumeTries < 10) setTimeout(resumePendingAnalyses, 3e3);
      return;
    }
    const uid = currentUserId();
    if (!uid || closedOwners2.has(uid)) return;
    listRideActivities(uid).then((all) => {
      if (currentUserId() !== uid) return;
      pruneAnalysisRuns(all);
      all.forEach((activity) => queueAnalysis(activity));
    }).catch((error) => console.warn("RideActivity analysis resume skipped:", error));
  }
  async function saveAndAnalyzeRideOn(recording, details) {
    if (!recording?.ownerId || closedOwners2.has(recording.ownerId)) throw new Error("RIDE ON recording needs its account");
    const result = await saveRideOnRecording(recording, details);
    invalidate();
    if (result.activity) queueAnalysis(result.activity);
    return result;
  }
  var $ = (id) => document.getElementById(id);
  var esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var icon2 = (name, extra = "") => `<span class="material-symbols-outlined${extra ? ` ${extra}` : ""}" aria-hidden="true">${name}</span>`;
  var I18N = () => globalThis.PowderlineI18n;
  var L = (text) => I18N()?.tr ? I18N().tr(text) : text;
  var LS = (text) => I18N()?.trIn ? I18N().trIn("short", text) : text;
  var F = (ko, ...args) => I18N()?.format ? I18N().format(ko, ...args) : ko.replace(/\{(\d)\}/g, (_, i) => args[i] ?? "");
  var val = (value, unit) => {
    const u = unit ? I18N()?.trIn ? I18N().trIn("unit", unit) : unit : "";
    return value == null ? '<span class="mr-na">\u2014</span>' : `${esc(value)}${u ? `<small>${esc(u)}</small>` : ""}`;
  };
  var MAX_FILE_BYTES2 = 100 * 1024 * 1024;
  var ALL_FILTERS = () => ({ query: "", order: "desc", year: "all", type: "all" });
  var gStat = (a, field) => a.garminStats?.[field] ?? null;
  var sToMs = (seconds) => seconds == null ? null : seconds * 1e3;
  function garminStatCells(a, stat, time) {
    const g = a.garminStats || {};
    const cells = [
      ["\uC6B4\uB3D9 \uC2DC\uAC04", g.durationS != null ? time(sToMs(g.durationS)) : null, "mr-time"],
      ["\uC774\uB3D9 \uC2DC\uAC04", g.movingDurationS != null ? time(sToMs(g.movingDurationS)) : null, "mr-time mr-accent"],
      ["\uAC70\uB9AC", g.distanceM != null ? val(km(g.distanceM), "km") : null, "mr-mid mr-accent"],
      ["\uC18C\uBAA8 \uCE7C\uB85C\uB9AC", g.calories != null ? val(whole(g.calories), "kcal") : null, "mr-mid"],
      ["\uD3C9\uADE0 \uC2EC\uBC15\uC218", g.avgHeartRateBpm != null ? val(whole(g.avgHeartRateBpm), "bpm") : null, "mr-mid"],
      ["\uCD5C\uB300 \uC2EC\uBC15\uC218", g.maxHeartRateBpm != null ? val(whole(g.maxHeartRateBpm), "bpm") : null, "mr-mid"],
      ["\uD3C9\uADE0 \uC18D\uB3C4", g.avgSpeedMps != null ? val(kmh(g.avgSpeedMps), "km/h") : null, "mr-mid"],
      ["\uCD5C\uACE0 \uC18D\uB3C4", g.maxSpeedMps != null ? val(kmh(g.maxSpeedMps), "km/h") : null, "mr-mid"],
      ["\uB204\uC801 \uC0C1\uC2B9 \uACE0\uB3C4", g.ascentM != null ? val(whole(g.ascentM), "m") : null, "mr-mid"],
      ["\uB204\uC801 \uD558\uAC15 \uACE0\uB3C4", g.descentM != null ? val(whole(g.descentM), "m") : null, "mr-mid"]
    ];
    return cells.filter(([, value]) => value != null).map(([label, value, cls]) => stat(L(label), value, cls)).join("");
  }
  function garminLaps(a) {
    const laps = a.garminStats?.laps || [];
    if (!laps.length) return "";
    return `<div class="mr-runs">${laps.map((lap, i) => `<div class="mr-sub mr-pad-sm mr-row">
    <div class="mr-h2"><span class="mr-run-no">L${i + 1}</span><div><b class="mr-block">${esc(lap.durationS != null ? formatDuration(lap.durationS * 1e3) : "\u2014")}</b>
      <span class="mr-small">${esc([
      lap.distanceM != null ? `${km(lap.distanceM)} km` : null,
      lap.avgHeartRateBpm != null ? `${whole(lap.avgHeartRateBpm)} bpm` : null,
      lap.calories != null ? `${whole(lap.calories)} kcal` : null
    ].filter(Boolean).join(" \xB7 ") || "\u2014")}</span></div></div>
    <div class="mr-right"><b class="mr-accent mr-block">${lap.avgSpeedMps != null ? `${kmh(lap.avgSpeedMps)} km/h` : "\u2014"}</b><span class="mr-small">${L("\uD3C9\uADE0 \uC18D\uB3C4")}</span></div></div>`).join("")}</div>`;
  }
  var state = {
    view: "list",
    activities: null,
    detailId: null,
    filters: ALL_FILTERS(),
    pending: null,
    importing: false,
    returnFocus: null,
    sizes: /* @__PURE__ */ new Map(),
    runModal: null,
    gpsModal: false,
    chart: null,
    runChart: null,
    folds: { runs: false, stats: false, garmin: false },
    // 개별 라이딩 구간 / 라이딩 통계 / Garmin 제공 통계: folded by default
    edits: /* @__PURE__ */ new Map(),
    editsUser: void 0,
    edit: null,
    // edits: visible title / memo / photo per activity; edit: the open draft
    share: null,
    deleteConfirm: false,
    deleting: false,
    deleteError: null,
    // share preview / detail deletion dialog
    gpx: null
  };
  var screen = null;
  function invalidate() {
    state.activities = null;
    if (screen && !screen.hidden) void render({ focus: false });
    else void refreshEntry();
  }
  var garminKey = (item) => typeof item.activityKey === "string" && item.activityKey ? item.activityKey : `row-${item.id}`;
  var garminText = (value) => typeof value === "string" && value.trim() ? value.trim() : null;
  function garminSummaryStats(item) {
    const stats2 = item.summaryStats && typeof item.summaryStats === "object" ? item.summaryStats : {};
    const values = { ...stats2, ...item.durationSeconds != null && stats2.durationS == null ? { durationS: item.durationSeconds } : {} };
    return Object.keys(values).length ? { ...values, sources: ["summary"] } : null;
  }
  function mergeGarminStats(summary, fit3) {
    if (!summary && !fit3) return null;
    return { ...summary || {}, ...fit3 || {}, laps: fit3?.laps || [], sources: [...summary?.sources || [], ...fit3?.sources || []] };
  }
  var GARMIN_OUTCOME = { created: "imported", updated: "updated", unchanged: "duplicate" };
  var GARMIN_FINISHED = /* @__PURE__ */ new Set(["imported", "duplicate", "skipped"]);
  function garminOwner(owner) {
    const uid = currentUserId();
    if (!owner || owner !== uid || closedOwners2.has(owner)) throw Object.assign(new Error("Garmin import account changed"), { name: "AccountChangedError" });
    return owner;
  }
  async function importGarminSummary(item, owner = currentUserId()) {
    owner = garminOwner(owner);
    const stats2 = garminSummaryStats(item);
    const type = garminText(item.activityType), name = garminText(item.activityName);
    if (!stats2 && !type && !name) return null;
    const key = garminKey(item);
    if (GARMIN_FINISHED.has(item.status) && !await getRideActivityByFingerprint(`garmin:${key}`, owner)) return null;
    const startedAt = item.startTime || null;
    const result = await upsertGarminActivity({
      schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
      id: crypto.randomUUID(),
      ownerId: owner,
      name: name || L(activityTypeLabel(type ? type.toUpperCase() : "RIDE")),
      source: { format: "GARMIN", fingerprint: `garmin:${key}`, provider: "garmin", activityKey: key, activityType: type, activityName: name },
      startedAt,
      endedAt: startedAt && stats2?.durationS != null ? new Date(Date.parse(startedAt) + stats2.durationS * 1e3).toISOString() : null,
      tracks: [],
      segments: [],
      garminStats: stats2
    });
    if (result.status !== "unchanged") invalidate();
    return GARMIN_OUTCOME[result.status];
  }
  async function importGarminFile(file, item = {}, owner = currentUserId()) {
    owner = garminOwner(owner);
    const format = (file.name.split(".").pop() || "").toUpperCase();
    if (!["FIT", "TCX", "GPX"].includes(format)) return { result: "unreadable", reason: "unsupported_format" };
    if (!file.size || file.size > MAX_FILE_BYTES2) return { result: "unreadable", reason: "invalid_size" };
    const fileFingerprint = await fingerprintFile(format, file);
    const key = garminKey(item);
    const own = await getRideActivityByFingerprint(`garmin:${key}`, owner);
    if (!own && await getRideActivityByFingerprint(fileFingerprint, owner)) return { result: "duplicate", reason: null };
    let activity;
    try {
      activity = await convertRideFile(file, { fingerprint: fileFingerprint, garmin: {
        activityKey: key,
        activityType: garminText(item.activityType),
        activityName: garminText(item.activityName),
        startTime: item.startTime || null
      } });
    } catch (error) {
      if (!(error instanceof RideImportError)) throw error;
      return { result: "unreadable", reason: String(error.code || "invalid_file").toLowerCase().slice(0, 40) };
    }
    garminOwner(owner);
    const result = await upsertGarminActivity({ ...activity, ownerId: owner, garminStats: mergeGarminStats(garminSummaryStats(item), activity.garminStats) });
    if (result.activity?.analysisState === "READY" && needsAnalysis(result.activity)) queueAnalysis(result.activity);
    if (result.status !== "unchanged") invalidate();
    return { result: GARMIN_OUTCOME[result.status], reason: null };
  }
  var currentUserId = () => {
    try {
      return window.PowderlineAccount?.userId?.() || null;
    } catch {
      return null;
    }
  };
  async function loadActivities() {
    syncAccount();
    const uid = currentUserId();
    if (!uid) {
      state.activities = [];
      state.edits = /* @__PURE__ */ new Map();
      state.editsUser = null;
      return state.activities;
    }
    if (!state.activities || state.editsUser !== uid) {
      const list = await listRideActivities(uid);
      let edits;
      try {
        edits = await listRideActivityEdits({ userId: uid });
      } catch (error) {
        console.warn("MY RIDE edits unavailable:", error?.name);
        edits = /* @__PURE__ */ new Map();
      }
      if (currentUserId() !== uid) return [];
      state.activities = list;
      revokePhotoUrls();
      state.edits = edits;
      state.editsUser = uid;
    }
    return state.activities;
  }
  var ownedActivity = (id) => getOwnedRideActivity(id, currentUserId());
  var activeAccount;
  function syncAccount() {
    const uid = currentUserId();
    if (uid === activeAccount) return false;
    const first = activeAccount === void 0;
    activeAccount = uid;
    for (const id of analysisQueued) {
      try {
        cancelAnalysisJob(id);
      } catch {
      }
    }
    analysisQueue.length = 0;
    analysisQueued.clear();
    analysisOwner.clear();
    analysisTried.clear();
    analysisFailedNow.clear();
    state.activities = null;
    state.edits = /* @__PURE__ */ new Map();
    state.editsUser = null;
    revokePhotoUrls();
    if (!first && screen && !screen.hidden) close();
    if (uid) setTimeout(resumePendingAnalyses, 1500);
    void refreshEntry();
    return true;
  }
  var editOf = (activity) => state.edits.get(activity?.id) || null;
  var titleOf = (activity) => editOf(activity)?.title || activity.name;
  var shownTitle = (activity) => editOf(activity)?.title || L(activity.name);
  var photoUrls = /* @__PURE__ */ new Map();
  function photoUrl(activity, kind = "thumb") {
    const edit = editOf(activity), blob = edit?.photo?.[kind];
    if (!blob) return null;
    const key = `${activity.id}:${kind}:${edit.updatedAt}`;
    if (!photoUrls.has(key)) photoUrls.set(key, URL.createObjectURL(blob));
    return photoUrls.get(key);
  }
  function revokePhotoUrls() {
    photoUrls.forEach((url) => URL.revokeObjectURL(url));
    photoUrls.clear();
  }
  function sizeOf(activity) {
    const key = `${activity.id}:${activity.summary?.analysisVersion ?? 0}:${activity.name}`;
    if (!state.sizes.has(key)) state.sizes.set(key, approxBytes(activity) ?? 0);
    return state.sizes.get(key);
  }
  async function refreshEntry() {
    const cards = document.querySelectorAll("[data-mr-entry]");
    if (!cards.length) return;
    let count = "\u2014", bytes = "\u2014";
    try {
      const list = await loadActivities();
      count = F("{0}\uAC1C", list.length);
      bytes = formatBytes(list.reduce((sum, a) => sum + sizeOf(a), 0));
    } catch {
    }
    cards.forEach((card) => {
      card.querySelector("[data-mr-count]").textContent = count;
      card.querySelector("[data-mr-bytes]").textContent = bytes;
    });
  }
  function header({ kicker, title, actions = "" }) {
    return `<header class="mr-header"><div class="mr-header-in">
    <div class="mr-header-left"><div><span class="mr-kicker">${esc(kicker)}</span><h1 id="mrTitle" class="mr-title" tabindex="-1">${esc(L(title))}</h1></div></div>
    <div class="mr-header-right">${actions}</div></div></header>`;
  }
  function routeSvg(activity, { w = 320, h = 180, cls = "mr-route", label = "GPS \uACBD\uB85C" } = {}) {
    const g = routeGeometry(activity, { w, h });
    if (!g) return `<div class="${cls} mr-route-empty">${icon2("location_off")}<span>${L("\uD45C\uC2DC\uD560 GPS \uC88C\uD45C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4")}</span></div>`;
    const lines = g.lines.map((line) => {
      const style = SEGMENT_STYLE[line.type] || { color: "#38BDF8", dash: null };
      const width = line.type === "RUN" || line.type == null ? 3 : 2.2;
      return `<polyline points="${line.coords.map((c) => c.join(",")).join(" ")}" stroke="${style.color}" stroke-width="${width}"${style.dash ? ` stroke-dasharray="${style.dash}"` : ""} fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join("");
    const dot = (p, color) => p ? `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${color}" stroke="#0F1418" stroke-width="2"/>` : "";
    return `<svg class="${cls}" viewBox="0 0 ${g.w} ${g.h}" role="img" aria-label="${esc(shownTitle(activity))} ${esc(L(label))}">${lines}${dot(g.end, "#38BDF8")}${dot(g.start, "#10B981")}</svg>`;
  }
  function legend(activity) {
    if (!activity.segments.length || !hasTime(activity)) return "";
    const counts = segmentCounts(activity);
    const types = SEGMENT_ORDER.filter((t) => counts[t] || t === "RUN" || t === "LIFT");
    return `<div class="mr-legend">${types.map((t) => `<span><i style="background:${SEGMENT_STYLE[t].color}"></i>${L(SEGMENT_STYLE[t].label)}</span>`).join("")}</div>`;
  }
  function plainPieces(series, key) {
    const pieces = [];
    let piece = null;
    for (const p of series) {
      if (!piece || p.gapBefore) pieces.push(piece = { type: "RUN", points: [] });
      if (Number.isFinite(p[key])) piece.points.push({ x: p.x, y: p[key] });
    }
    return pieces;
  }
  function chart(series, key, x0, x1, timeline, activity, { fill = false } = {}) {
    const span = Math.max(x1 - x0, 1);
    const X = (x) => ((x - x0) / span * 300).toFixed(1);
    const value = (t, estimated) => displayValueAt(series, key, t, { interpolate: estimated });
    const pieces = !timeline.length ? plainPieces(series, key) : timeline.map((e) => {
      const inferred = e.gap || e.estimated || !e.measured;
      const samples = inferred ? [] : series.filter((p) => p.x > e.t0 && p.x < e.t1 && Number.isFinite(p[key]));
      const points = [
        { x: e.t0, y: value(e.t0, inferred) },
        ...samples.map((p) => ({ x: p.x, y: p[key] })),
        { x: e.t1, y: value(e.t1, inferred) }
      ].filter((p) => Number.isFinite(p.y));
      return { type: e.type, points };
    });
    const values = series.filter((p) => Number.isFinite(p[key])).map((p) => p[key]).concat(pieces.flatMap((p) => p.points.map((q) => q.y)));
    const strip = `<g class="mr-strip">${timeline.map((e) => `<rect x="${X(e.t0)}" y="86" width="${Math.max(0.4, (e.t1 - e.t0) / span * 300).toFixed(1)}" height="4" fill="${SEGMENT_STYLE[e.type].color}"${e.measured ? "" : ' fill-opacity="0.75"'}/>`).join("")}</g>`;
    if (values.length < 2) return `<div class="mr-chart-box" data-chart="${key}"><svg viewBox="0 0 300 90" class="mr-chart" preserveAspectRatio="none" aria-hidden="true">${strip}</svg><div class="mr-chart-empty-in">${L("\uCE21\uC815 \uB370\uC774\uD130 \uC5C6\uC74C")}</div><i class="mr-cursor" hidden></i></div>`;
    let y0 = Math.min(...values), y1 = Math.max(...values);
    if (y1 - y0 < 1) {
      y0 -= 1;
      y1 += 1;
    }
    const Y = (y) => (80 - (y - y0) / (y1 - y0) * 74).toFixed(1);
    const lines = pieces.filter((piece) => piece.points.length > 1);
    const color = (type) => SEGMENT_STYLE[type].color;
    const areas = fill ? lines.map((c) => `<path d="M${X(c.points[0].x)},80 L${c.points.map((q) => `${X(q.x)},${Y(q.y)}`).join(" L")} L${X(c.points.at(-1).x)},80 Z" fill="${color(c.type)}" fill-opacity="0.12"/>`).join("") : "";
    return `<div class="mr-chart-box" data-chart="${key}"><svg viewBox="0 0 300 90" class="mr-chart" preserveAspectRatio="none" aria-hidden="true">${areas}${lines.map((c) => `<polyline points="${c.points.map((q) => `${X(q.x)},${Y(q.y)}`).join(" ")}" stroke="${color(c.type)}" stroke-width="2" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join("")}${strip}</svg>
    <i class="mr-cursor" hidden></i></div>`;
  }
  function rideCard(activity) {
    const s = activity.summary || {};
    const resort = resortOf(activity);
    const status = activity.analysisState === "MISSING_TIME" ? `<span class="mr-badge">${L("\uC2DC\uAC01 \uC815\uBCF4 \uC5C6\uC74C")}</span>` : {
      pending: `<span class="mr-badge">${L("\uBD84\uC11D \uB300\uAE30")}</span>`,
      running: `<span class="mr-badge">${L("\uBD84\uC11D \uC911")}</span>`,
      failed: `<span class="mr-badge">${L("\uBD84\uC11D \uC2E4\uD328")}</span>`
    }[analysisStatus(activity)] || "";
    const thumb = photoUrl(activity, "thumb");
    const typeKey = activityTypeKey(activity), route = hasRoute(activity);
    const typeTag = typeKey !== "RIDE" ? `<span class="mr-source mr-type-tag">${icon2(activityTypeIcon(typeKey))}${esc(L(activityTypeLabel(typeKey)))}</span>` : "";
    return `<button type="button" class="mr-card mr-ride-card" data-action="open-detail" data-id="${esc(activity.id)}">
    <div class="mr-ride-thumb">${thumb ? `<img class="mr-thumb-photo" src="${thumb}" alt="" loading="lazy" decoding="async">` : route ? routeSvg(activity, { w: 320, h: 160, cls: "mr-thumb-svg" }) : `<div class="mr-thumb-svg mr-thumb-type">${icon2(activityTypeIcon(typeKey))}</div>`}
      <div class="mr-thumb-tags"><span class="mr-source ${isExternal(activity) ? "mr-source-ext" : ""}">${esc(L(sourceLabel(activity)))}</span>${typeTag}${status}</div>
      <span class="mr-thumb-note">${L(thumb ? "\uB77C\uC774\uB529 \uC0AC\uC9C4" : route ? "GPS \uACBD\uB85C \uC378\uB124\uC77C" : "GPS \uACBD\uB85C \uC5C6\uC74C")}</span></div>
    <div class="mr-ride-body">
      <div><div class="mr-ride-meta"><span class="mr-resort">${esc(L(resort?.name || "\uC704\uCE58 \uBBF8\uD655\uC778"))}</span><span class="mr-date">${esc(L(dateLabel(activity)))}</span></div>
      <h3 class="mr-ride-name">${esc(shownTitle(activity))}</h3></div>
      <div class="mr-ride-stats">${!route ? `
        <div><span>${LS("\uC6B4\uB3D9 \uC2DC\uAC04")}</span><b>${esc(formatShortDuration(sToMs(gStat(activity, "durationS"))))}</b></div>
        <div><span>${LS("\uAC70\uB9AC")}</span><b>${val(km(gStat(activity, "distanceM")), "km")}</b></div>
        <div><span>${LS("\uC18C\uBAA8 \uCE7C\uB85C\uB9AC")}</span><b>${val(whole(gStat(activity, "calories")), "kcal")}</b></div>
        <div><span>${LS("\uD3C9\uADE0 \uC2EC\uBC15\uC218")}</span><b class="mr-accent">${val(whole(gStat(activity, "avgHeartRateBpm")), "bpm")}</b></div>` : isGeneralSport(activity) ? `
        <div><span>${LS("\uC774\uB3D9 \uAC70\uB9AC")}</span><b>${val(km(gStat(activity, "distanceM") ?? s.totalDistanceM), "km")}</b></div>
        <div><span>${LS("\uC774\uB3D9 \uC2DC\uAC04")}</span><b>${esc(formatShortDuration(sToMs(gStat(activity, "movingDurationS")) ?? s.movingMs))}</b></div>
        <div><span>${LS("\uD3C9\uADE0 \uC18D\uB3C4")}</span><b>${val(kmh(gStat(activity, "avgSpeedMps") ?? s.averageSpeedMps), "km/h")}</b></div>
        <div><span>${LS("\uB204\uC801 \uC0C1\uC2B9")}</span><b class="mr-accent">${val(whole(gStat(activity, "ascentM") ?? s.totalAscentM), "m")}</b></div>` : `
        <div><span>${LS("\uD65C\uC8FC \uAC70\uB9AC")}</span><b>${val(km(s.runDistanceM), "km")}</b></div>
        <div><span>${LS("\uCD5C\uACE0 \uC18D\uB3C4")}</span><b>${val(kmh(s.maxSpeedMps), "km/h")}</b></div>
        <div><span>${LS("\uD558\uAC15 \uACE0\uB3C4")}</span><b class="mr-accent">${val(whole(s.descentM), "m")}</b></div>
        <div><span>${LS("\uB77C\uC774\uB529")}</span><b>${val(s.rideCount, "\uD68C")}</b></div>`}
      </div></div></button>`;
  }
  function listView(all) {
    const f = state.filters;
    const years = yearsOf(all);
    if (f.year !== "all" && !years.includes(Number(f.year))) f.year = "all";
    const types = activityTypeOptions(all);
    if (f.type !== "all" && !types.some((t) => t.key === f.type)) f.type = "all";
    const shown = filterActivities(all.map((a) => editOf(a)?.title ? { ...a, name: titleOf(a) } : a), f);
    const stats2 = seasonStats(shown);
    const isAll = !f.query.trim() && f.order === "desc" && f.year === "all";
    const scope = f.query.trim() ? F("\uAC80\uC0C9 \uACB0\uACFC {0}\uAC74", shown.length) : f.year !== "all" ? F("{0}\uB144 {1}\uAC74", f.year, shown.length) : F("\uC804\uCCB4 {0}\uAC74", all.length);
    return `${header({ kicker: "MY RIDE", title: "\uB0B4 \uB77C\uC774\uB529 \uAE30\uB85D" })}
  <main class="mr-main">
    <section class="mr-card mr-stats-compact">
      <div class="mr-row"><div class="mr-h2">${icon2("analytics", "mr-accent")}<h2>${L("\uB204\uC801 \uD1B5\uACC4")}</h2><span class="mr-scope">${esc(scope)}</span></div>
        <div class="mr-filter">${years.length ? `<label class="mr-year${f.year !== "all" ? " is-on" : ""}"><select data-input="year" aria-label="${L("\uC5F0\uB3C4 \uC120\uD0DD")}">
          <option value="all"${f.year === "all" ? " selected" : ""}>${L("\uC5F0\uB3C4")}</option>${years.map((y) => `<option value="${y}"${String(y) === String(f.year) ? " selected" : ""}>${esc(F("{0}\uB144", y))}</option>`).join("")}
        </select>${icon2("expand_more")}</label>` : ""}
        <button type="button" class="mr-chip ${isAll ? "is-on" : ""}" aria-pressed="${isAll}" data-action="all">${L("\uC804\uCCB4")}</button></div></div>
      <div class="mr-stat-row">
        <div><span>${LS("\uB77C\uC774\uB529 \uC77C\uC218")}</span><b>${val(stats2.days, "\uC77C")}</b></div>
        <div><span>${LS("\uD65C\uC8FC \uAC70\uB9AC")}</span><b class="mr-accent">${val(km(stats2.runDistanceM), "km")}</b></div>
        <div><span>${LS("\uD558\uAC15 \uACE0\uB3C4")}</span><b>${val(whole(stats2.descentM), "m")}</b></div>
        <div><span>${LS("\uB77C\uC774\uB529 \uD69F\uC218")}</span><b>${val(stats2.rideCount, "\uD68C")}</b></div>
      </div>
    </section>
    <section class="mr-card mr-import-banner mr-import-slim">
      <div class="mr-banner-text"><div><h3>${L("\uC678\uBD80 GPS \uAE30\uB85D \uAC00\uC838\uC624\uAE30")}</h3><p>${L("FIT \xB7 TCX \xB7 GPX \uC9C0\uC6D0")}</p></div></div>
      <button type="button" class="mr-btn mr-btn-primary" data-action="open-import">${icon2("add")}<span>${L("\uD30C\uC77C \uAC00\uC838\uC624\uAE30")}</span></button>
    </section>
    ${garminCard()}
    ${!all.length ? `<section class="mr-card mr-empty">
      <div class="mr-empty-icon">${icon2("route")}</div>
      <h3>${L("\uC544\uC9C1 \uC800\uC7A5\uB41C \uB77C\uC774\uB529 \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4")}</h3>
      <p>${L("RIDE ON\uC73C\uB85C \uC9C1\uC811 \uAE30\uB85D\uD558\uAC70\uB098, \uC678\uBD80 GPS \uD30C\uC77C \uB610\uB294 Garmin \uC5F0\uB3D9\uC73C\uB85C \uAE30\uB85D\uC744 \uAC00\uC838\uC640 \uC0C1\uC138 \uBD84\uC11D\uC744 \uC2DC\uC791\uD558\uC138\uC694.")}</p>
      <button type="button" class="mr-btn mr-btn-primary" data-action="open-import">${icon2("upload_file")}<span>${L("\uC678\uBD80 GPS \uAE30\uB85D \uAC00\uC838\uC624\uAE30")}</span></button>
    </section>` : `<section class="mr-controls">
      <label class="mr-type${f.type !== "all" ? " is-on" : ""}">${icon2(f.type === "all" ? "apps" : activityTypeIcon(f.type), "mr-type-icon")}<select data-input="type" aria-label="${L("\uD65C\uB3D9 \uC885\uB958 \uC120\uD0DD")}">
        <option value="all"${f.type === "all" ? " selected" : ""}>${esc(F("\uC804\uCCB4 \uD65C\uB3D9 ({0})", all.length))}</option>${types.map((t) => `<option value="${esc(t.key)}"${t.key === f.type ? " selected" : ""}>${esc(`${L(t.label)} (${t.count})`)}</option>`).join("")}
      </select>${icon2("expand_more", "mr-type-caret")}</label>
      <div class="mr-search-row">
        <label class="mr-search">${icon2("search")}<input type="search" data-input="query" value="${esc(f.query)}" placeholder="${L("\uC2DC\uC98C(25/26), \uB0A0\uC9DC, \uC2A4\uD0A4\uC7A5\uBA85, \uC81C\uBAA9 \uAC80\uC0C9")}" aria-label="${L("\uB77C\uC774\uB529 \uAE30\uB85D \uAC80\uC0C9")}"></label>
        <button type="button" class="mr-tool" data-action="sort">${icon2("swap_vert", "mr-accent")}<span>${L(f.order === "desc" ? "\uCD5C\uC2E0\uC21C" : "\uC624\uB798\uB41C \uC21C")}</span></button>
      </div>
    </section>
    <section class="mr-ride-grid" aria-live="polite">${shown.length ? shown.map(rideCard).join("") : `<p class="mr-none">${L("\uC870\uAC74\uC5D0 \uB9DE\uB294 \uAE30\uB85D\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.")}</p>`}</section>`}
  </main>`;
  }
  var garminNotice = (notice) => Array.isArray(notice) ? notice.map((part) => typeof part === "string" ? L(part) : F(part.text, ...part.values || [])).join(" ") : L(notice);
  var GARMIN_LOGO = "./images/garmin-connect.png";
  function garminCard() {
    const g = garminState();
    const busy = g.status === GARMIN_STATUS.CONNECTING || g.status === GARMIN_STATUS.DISCONNECTING;
    const connected = g.status === GARMIN_STATUS.CONNECTED;
    const title = g.status === GARMIN_STATUS.CONNECTING ? "Garmin Connect \uC5F0\uACB0 \uC911" : g.status === GARMIN_STATUS.DISCONNECTING ? "Garmin Connect \uC5F0\uACB0 \uD574\uC81C \uC911" : connected && g.syncing ? "Garmin \uAE30\uB85D \uAC00\uC838\uC624\uB294 \uC911" : connected && g.reauthRequired ? "Garmin \uC7AC\uC5F0\uACB0 \uD544\uC694" : connected && g.permission === "denied" ? "Garmin \uD65C\uB3D9 \uACF5\uC720 \uAD8C\uD55C \uD544\uC694" : connected && g.permission !== "granted" ? "Garmin \uAD8C\uD55C \uD655\uC778 \uC911" : connected ? "Garmin Connect \uC5F0\uACB0 \uC644\uB8CC" : g.status === GARMIN_STATUS.FAILED ? "Garmin Connect \uC5F0\uACB0 \uC2E4\uD328" : "Garmin Connect";
    const actions = connected ? `<div class="mr-garmin-icons">
      <button type="button" class="mr-garmin-icon-btn is-sync" data-action="garmin-sync" aria-label="${esc(L("Garmin \uC0C8 \uAE30\uB85D \uAC00\uC838\uC624\uAE30"))}" title="${esc(L("Garmin \uC0C8 \uAE30\uB85D \uAC00\uC838\uC624\uAE30"))}"${g.syncing ? ' disabled aria-busy="true"' : ""}>${icon2("sync", g.syncing ? "mr-spin" : "")}</button>
      <button type="button" class="mr-garmin-icon-btn is-disconnect" data-action="garmin-disconnect" aria-label="${esc(L("Garmin \uC5F0\uACB0 \uD574\uC81C"))}" title="${esc(L("Garmin \uC5F0\uACB0 \uD574\uC81C"))}"${g.syncing ? " disabled" : ""}>${icon2("sync_disabled")}</button></div>` : `<button type="button" class="mr-btn mr-btn-primary mr-garmin-action" data-action="garmin-connect"${busy ? ' disabled aria-busy="true"' : ""}>${busy ? icon2("progress_activity", "mr-spin") : ""}<span>${L("Garmin Connect \uC5F0\uACB0")}</span></button>`;
    return `<section class="mr-card mr-garmin-panel is-${esc(g.status)}">
    <div class="mr-garmin-heading"><img class="mr-garmin-logo" src="${GARMIN_LOGO}" alt="" width="24" height="24" decoding="async">${icon2("watch", "mr-garmin-fallback")}<span>${L(title)}</span></div>
    ${actions}
    ${g.notice ? `<p class="mr-garmin-notice" role="status" aria-live="polite">${icon2("info")}<span>${esc(garminNotice(g.notice))}</span></p>` : ""}
  </section>`;
  }
  function importView() {
    const p = state.pending;
    let preview = "";
    if (p?.error) preview = `<section class="mr-card mr-pad mr-alert" role="alert">${icon2("error", "mr-err")}<div><b>${esc(p.fileName)}</b><p>${esc(L(p.error))}</p></div></section>`;
    else if (p?.busy) preview = `<section class="mr-card mr-pad mr-alert" role="status">${icon2("progress_activity", "mr-spin mr-accent")}<div><b>${esc(p.fileName)}</b><p>${esc(L(p.busy))}</p></div></section>`;
    else if (p?.duplicate) preview = `<section class="mr-card mr-pad mr-alert" role="status">${icon2("info", "mr-accent")}<div><b>${esc(p.fileName)}</b><p>${esc(F("\uC774\uBBF8 \uAC00\uC838\uC628 \uD30C\uC77C\uC785\uB2C8\uB2E4. ({0})", shownTitle(p.duplicate)))}</p>
      <button type="button" class="mr-link" data-action="open-detail" data-id="${esc(p.duplicate.id)}">${L("\uAE30\uC874 \uAE30\uB85D \uC5F4\uAE30")}</button></div></section>`;
    else if (p?.activity) {
      const a = p.activity, s = a.summary || {}, resort = resortOf(a);
      preview = `<section class="mr-card mr-pad mr-stack mr-preview">
      <div class="mr-row"><div class="mr-file">${icon2("check_circle", "mr-ok")}<span>${esc(p.fileName)}</span></div><span class="mr-mono">${formatBytes(p.fileBytes)}</span></div>
      <div class="mr-sub mr-pad-sm mr-stack-sm">
        <div class="mr-row"><span class="mr-label mr-accent">${esc(resort ? F("{0} \xB7 \uB0A0\uC9DC \uC790\uB3D9 \uC778\uC2DD\uB428", L(resort.name)) : L("\uC2A4\uD0A4\uC7A5 \uBBF8\uC778\uC2DD \xB7 \uB0A0\uC9DC \uC790\uB3D9 \uC778\uC2DD\uB428"))}</span><span class="mr-mono mr-warn">${L("\uC678\uBD80 GPS")}</span></div>
        <label class="mr-field"><span>${L("\uC790\uB3D9 \uC0DD\uC131\uB41C \uB77C\uC774\uB529 \uC81C\uBAA9 (\uC218\uC815 \uAC00\uB2A5)")}</span><input type="text" data-input="title" maxlength="80" value="${esc(p.titleEdited ? p.title : L(p.title))}"></label>
        <span class="mr-small">${esc(F("{0} \xB7 GPS {1}\uC810", L(dateLabel(a, { weekday: true })), pointCount(a).toLocaleString("ko-KR")))}</span>
      </div>
      ${a.analysisState !== "READY" ? `<p class="mr-note">${icon2("schedule")}${L("\uC2DC\uAC01 \uC815\uBCF4\uAC00 \uC5C6\uB294 \uAE30\uB85D\uC785\uB2C8\uB2E4. \uC804\uCCB4 \uACBD\uB85C \uD45C\uC2DC\uB9CC \uC9C0\uC6D0\uD558\uBA70 \uD1B5\uACC4\xB7\uAD6C\uAC04 \uBD84\uC11D\uC740 \uC81C\uACF5\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.")}</p>` : ""}
      <div class="mr-stat-grid">
        <div class="mr-stat"><span>${L("\uD65C\uC8FC \uAC70\uB9AC")}</span><b class="mr-accent">${val(km(s.runDistanceM), "km")}</b></div>
        <div class="mr-stat"><span>${L("\uCD5C\uACE0 \uC18D\uB3C4")}</span><b>${val(kmh(s.maxSpeedMps), "km/h")}</b></div>
        <div class="mr-stat"><span>${L("\uD558\uAC15 \uACE0\uB3C4")}</span><b>${val(whole(s.descentM), "m")}</b></div>
        <div class="mr-stat"><span>${L("\uB77C\uC774\uB529 \uD69F\uC218")}</span><b>${val(s.rideCount, "\uD68C")}</b></div>
      </div>
      <div class="mr-sub mr-preview-route">${routeSvg(a, { w: 320, h: 150 })}${legend(a)}</div>
    </section>`;
    }
    const canSave = Boolean(p?.activity) && !state.importing;
    return `${header({ kicker: "IMPORT GPS RIDE", title: "\uC678\uBD80 GPS \uAE30\uB85D \uAC00\uC838\uC624\uAE30" })}
  <main class="mr-main mr-main-dock">
    <section class="mr-card mr-pad mr-stack">
      <div class="mr-row"><h2 class="mr-h2-text">${L("\uD45C\uC900 GPS \uD30C\uC77C \uC120\uD0DD")}</h2><span class="mr-mono mr-accent">FIT \xB7 TCX \xB7 GPX</span></div>
      <label class="mr-drop${state.importing ? " is-disabled" : ""}">
        <input type="file" accept=".fit,.tcx,.gpx" class="mr-sr" data-input="file" ${state.importing || p?.busy ? "disabled" : ""}>
        <span class="mr-drop-icon">${icon2("upload_file")}</span>
        <b>${L("\uAE30\uAE30\uC5D0\uC11C GPS \uD30C\uC77C \uC120\uD0DD\uD558\uAE30")}</b>
        <span>${L("\uD2B9\uC815 \uC6CC\uCE58 \uC81C\uC870\uC0AC\uB098 \uC571\uC5D0 \uC885\uC18D\uB418\uC9C0 \uC54A\uC73C\uBA70, \uBAA8\uB4E0 \uD45C\uC900 FIT, TCX, GPX \uD30C\uC77C\uC744 \uC9C0\uC6D0\uD569\uB2C8\uB2E4. (\uCD5C\uB300 100 MB)")}</span>
      </label>
    </section>
    ${preview}
    <section class="mr-card-low mr-pad mr-info">${icon2("layers", "mr-accent")}
      <div><b>${L("RIDE ON \uAE30\uB85D\uACFC \uB3D9\uC77C\uD55C \uD1B5\uD569 \uAD00\uB9AC")}</b>
      <p>${L("\uAC00\uC838\uC628 \uC678\uBD80 GPS \uAE30\uB85D\uC740 \uC774 \uAE30\uAE30 \uB0B4\uBD80(IndexedDB)\uC5D0\uB9CC \uC800\uC7A5\uB418\uBA70, RIDE ON \uC9C1\uC811 \uAE30\uB85D\uACFC \uB3D9\uC77C\uD558\uAC8C \uAD6C\uAC04 \uBD84\uC11D\uACFC \uC0C1\uC138 \uD1B5\uACC4\uB97C \uC81C\uACF5\uD569\uB2C8\uB2E4. 3D \uB9AC\uD50C\uB808\uC774, \uC0AC\uC9C4 \uC568\uBC94, SNS \uACF5\uC720 \uCE74\uB4DC\uB294 \uB2E4\uC74C \uB2E8\uACC4\uC5D0\uC11C \uC81C\uACF5\uB429\uB2C8\uB2E4.")}</p></div>
    </section>
  </main>
  <footer class="mr-dock mr-dock-2">
    <button type="button" class="mr-btn mr-btn-ghost" data-action="back" ${state.importing ? "disabled" : ""}>${L("\uCDE8\uC18C")}</button>
    <button type="button" class="mr-btn mr-btn-primary" data-action="save-import" ${canSave ? "" : "disabled"}>${L(state.importing ? "\uC800\uC7A5 \uC911\u2026" : "MY RIDE\uC5D0 \uC800\uC7A5")}</button>
  </footer>`;
  }
  var runTitle = (r) => r.startedAt ? F("{0} \uCD9C\uBC1C", new Date(r.startedAt).toTimeString().slice(0, 5)) : F("\uD65C\uC8FC {0}", r.index);
  var derivedCache = /* @__PURE__ */ new Map();
  function derived(a) {
    const key = `${a.id}:${a.summary?.analysisVersion ?? 0}:${a.segments.length}`;
    if (!derivedCache.has(key)) {
      if (derivedCache.size > 4) derivedCache.delete(derivedCache.keys().next().value);
      const fixes = a.tracks.flatMap((track) => track.points).map((q) => ({ t: Date.parse(q.time), lng: q.lng, lat: q.lat })).filter((q) => Number.isFinite(q.t)).sort((x, y) => x.t - y.t);
      derivedCache.set(key, { runs: runList(a), series: telemetrySeries(a, { maxPoints: 600 }), timeline: activityTimeline(a), fixes, extras: null });
    }
    return derivedCache.get(key);
  }
  function detailView(a) {
    const s = a.summary || {};
    const resort = resortOf(a);
    const untimed = a.analysisState !== "READY";
    const range = elevationRange(a);
    const hr = heartRate(a);
    const shares = timeShares(a.summary);
    const { runs, series, timeline } = derived(a);
    const xs = series.map((p) => p.x);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    state.chart = untimed || !series.length ? null : { series, x0, x1, timeline, activity: a, root: ".mr-gps-dialog" };
    const openRun2 = state.runModal != null ? runs[state.runModal] : null;
    const editable = canEditRideActivity(a, currentUserId());
    const photo = photoUrl(a, "blob"), memo = editOf(a)?.memo;
    const stat = (label, value, cls = "", hl = false) => `<div class="mr-stat${hl ? " mr-stat-hl" : ""}"><span>${label}</span><b class="${cls}">${value}</b></div>`;
    const time = (ms) => esc(formatDuration(ms));
    const general = isGeneralSport(a);
    const route = hasRoute(a);
    const garminBody = a.garminStats ? `<div class="mr-stat-grid mr-stat-4">${garminStatCells(a, stat, time)}</div>
      ${garminLaps(a) ? `<div class="mr-sub mr-pad-sm"><b class="mr-h3-sm">${esc(F("\uB7A9 {0}\uAC1C", a.garminStats.laps.length))}</b></div>${garminLaps(a)}` : ""}
      <p class="mr-small">${L(route ? "Garmin\uC774 \uAE30\uB85D\uD55C \uAC12\uC785\uB2C8\uB2E4. \uC544\uB798 POWDERLINE \uBD84\uC11D\uC740 GPS \uACBD\uB85C\uB85C \uB530\uB85C \uACC4\uC0B0\uD569\uB2C8\uB2E4." : "Garmin\uC774 \uAE30\uB85D\uD55C \uAC12\uC785\uB2C8\uB2E4.")}</p>` : "";
    const garminFold = !garminBody ? "" : route ? fold("garmin", "Garmin \uC81C\uACF5 \uD1B5\uACC4", L("Garmin \uAE30\uB85D"), garminBody) : `<section class="mr-card mr-pad mr-stack-sm"><div class="mr-h2">${icon2("watch", "mr-accent")}<h3 class="mr-h2-text">${L("Garmin \uC81C\uACF5 \uD1B5\uACC4")}</h3></div>${garminBody}</section>`;
    const notice = !route ? `<p class="mr-note">${icon2("location_off")}${L("GPS \uACBD\uB85C\uAC00 \uC5C6\uB294 \uD65C\uB3D9\uC785\uB2C8\uB2E4. \uC9C0\uB3C4\uC640 \uACBD\uB85C \uBD84\uC11D \uC5C6\uC774 Garmin\uC774 \uC81C\uACF5\uD55C \uC6B4\uB3D9 \uD1B5\uACC4\uB9CC \uD45C\uC2DC\uD569\uB2C8\uB2E4.")}</p>` : untimed ? `<p class="mr-note">${icon2("schedule")}${L("\uC2DC\uAC01 \uC815\uBCF4\uAC00 \uC5C6\uB294 \uAE30\uB85D\uC785\uB2C8\uB2E4. \uC804\uCCB4 \uACBD\uB85C \uD45C\uC2DC\uB9CC \uC9C0\uC6D0\uD558\uBA70 \uD1B5\uACC4\xB7\uAD6C\uAC04 \uBD84\uC11D\xB7\uB9AC\uD50C\uB808\uC774\uB294 \uC81C\uACF5\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.")}</p>` : analysisStatus(a) === "failed" ? `<div class="mr-note" role="alert">${icon2("error")}<span>${L("\uAD6C\uAC04 \uBD84\uC11D\uC744 \uC644\uB8CC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC800\uC7A5\uB41C GPS \uAE30\uB85D\uC73C\uB85C \uB2E4\uC2DC \uBD84\uC11D\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.")}</span><button type="button" class="mr-pill" data-action="retry-analysis">${L("\uB2E4\uC2DC \uC2DC\uB3C4")}</button></div>` : analysisStatus(a) !== "done" ? `<p class="mr-note">${icon2("progress_activity", "mr-spin")}${L("\uAD6C\uAC04 \uBD84\uC11D \uC911\uC785\uB2C8\uB2E4\u2026")}</p>` : !general && s.liftReferenceStatus && s.liftReferenceStatus !== "available" ? `<p class="mr-note">${icon2("info")}${L("\uB9AC\uD504\uD2B8 \uB370\uC774\uD130\uAC00 \uC5C6\uB294 \uC9C0\uC5ED\uC774\uB77C \uB9AC\uD504\uD2B8\uB294 \uC774\uB3D9 \uD328\uD134\uC73C\uB85C\uB9CC \uAD6C\uBD84\uD588\uC2B5\uB2C8\uB2E4.")}</p>` : "";
    return `${header({
      kicker: "RIDE DETAILS",
      title: "\uB77C\uC774\uB529 \uC0C1\uC138 \uBD84\uC11D",
      actions: `${editable ? `<button type="button" class="mr-pill" data-action="edit">${icon2("edit")}<span>${L("\uD3B8\uC9D1")}</span></button>` : `<button type="button" class="mr-pill mr-soon" disabled aria-disabled="true" title="${L("\uB2E4\uB978 \uACC4\uC815\uC758 \uAE30\uB85D\uC740 \uD3B8\uC9D1\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4")}">${icon2("edit")}<span>${L("\uD3B8\uC9D1")}</span></button>`}${editable ? `<button type="button" class="mr-round" data-action="share" title="${L("SNS \uACF5\uC720 \uCE74\uB4DC")}" aria-label="${L("SNS \uACF5\uC720 \uCE74\uB4DC")}">${icon2("share")}</button><button type="button" class="mr-round" data-action="delete" title="${L("\uB77C\uC774\uB529 \uAE30\uB85D \uC0AD\uC81C")}" aria-label="${L("\uB77C\uC774\uB529 \uAE30\uB85D \uC0AD\uC81C")}">${icon2("delete")}</button>` : ""}`
    })}
  <main class="mr-main">
    <section class="mr-card mr-hero-lite">
      <div class="mr-row"><div class="mr-ride-meta"><span class="mr-resort">${esc(L(resort?.name || "\uC704\uCE58 \uBBF8\uD655\uC778"))}</span><span class="mr-date">${esc(L(dateLabel(a, { weekday: true })))}</span></div>
        <span class="mr-source ${isExternal(a) ? "mr-source-ext" : ""}">${a.source.format === "RIDE_ON" ? "RIDE ON" : esc(L(sourceLabel(a)))}</span></div>
      ${photo ? `<img class="mr-hero-photo" src="${photo}" alt="${L("\uB77C\uC774\uB529 \uC0AC\uC9C4")}" decoding="async">` : ""}
      <h2>${esc(shownTitle(a))}</h2>
      ${!route ? `<div class="mr-key-stats">
        <div><span>${LS("\uC6B4\uB3D9 \uC2DC\uAC04")}</span><b class="mr-accent">${esc(formatShortDuration(sToMs(gStat(a, "durationS"))))}</b></div>
        <div><span>${LS("\uAC70\uB9AC")}</span><b>${val(km(gStat(a, "distanceM")), "km")}</b></div>
        <div><span>${LS("\uC18C\uBAA8 \uCE7C\uB85C\uB9AC")}</span><b>${val(whole(gStat(a, "calories")), "kcal")}</b></div>
        <div><span>${LS("\uD3C9\uADE0 \uC2EC\uBC15\uC218")}</span><b>${val(whole(gStat(a, "avgHeartRateBpm")), "bpm")}</b></div>
        <div><span>${LS("\uCD5C\uB300 \uC2EC\uBC15\uC218")}</span><b class="mr-ok">${val(whole(gStat(a, "maxHeartRateBpm")), "bpm")}</b></div>
      </div>` : untimed ? "" : general ? `<div class="mr-key-stats">
        <div><span>${LS("\uC774\uB3D9 \uAC70\uB9AC")}</span><b class="mr-accent">${val(km(gStat(a, "distanceM") ?? s.totalDistanceM), "km")}</b></div>
        <div><span>${LS("\uC774\uB3D9 \uC2DC\uAC04")}</span><b>${esc(formatShortDuration(sToMs(gStat(a, "movingDurationS")) ?? s.movingMs))}</b></div>
        <div><span>${LS("\uD3C9\uADE0 \uC18D\uB3C4")}</span><b>${val(kmh(gStat(a, "avgSpeedMps") ?? s.averageSpeedMps), "km/h")}</b></div>
        <div><span>${LS("\uCD5C\uACE0 \uC18D\uB3C4")}</span><b>${val(kmh(gStat(a, "maxSpeedMps") ?? s.totalMaxSpeedMps), "km/h")}</b></div>
        <div><span>${LS("\uB204\uC801 \uC0C1\uC2B9")}</span><b class="mr-ok">${val(whole(gStat(a, "ascentM") ?? s.totalAscentM), "m")}</b></div>
      </div>` : `<div class="mr-key-stats">
        <div><span>${LS("\uD65C\uC8FC \uAC70\uB9AC")}</span><b class="mr-accent">${val(km(s.runDistanceM), "km")}</b></div>
        <div><span>${LS("\uCD5C\uACE0 \uACE0\uB3C4")}</span><b>${val(whole(s.highestElevationM), "m")}</b></div>
        <div><span>${LS("\uCD5C\uACE0 \uC18D\uB3C4")}</span><b>${val(kmh(s.maxSpeedMps), "km/h")}</b></div>
        <div><span>${LS("\uB77C\uC774\uB529")}</span><b>${val(s.rideCount, "\uD68C")}</b></div>
        <div><span>${LS("\uD558\uC774\uD06C\uC5C5")}</span><b class="mr-ok">${esc(formatShortDuration(s.ascentDurationMs))}</b></div>
      </div>`}
    </section>
    ${notice}
    ${route ? `<section class="mr-card mr-gps-summary"><div class="mr-row"><div class="mr-h2">${icon2("terrain", "mr-accent")}<h3>${L("GPS \uACBD\uB85C")}</h3></div>
      <button type="button" class="mr-fold-btn" data-action="open-gps" aria-haspopup="dialog">${L("\uC0C1\uC138\uBCF4\uAE30")}${icon2("open_in_full")}</button></div></section>
    <button type="button" class="mr-card mr-gps-summary mr-gpx-export" data-action="export-gpx" aria-haspopup="dialog">
      <span class="mr-h2">${icon2("download", "mr-accent")}<span class="mr-h2-text">${L("GPX \uACBD\uB85C \uB0B4\uBCF4\uB0B4\uAE30")}</span></span>${icon2("chevron_right", "mr-gpx-chevron")}</button>` : ""}
    ${garminFold}
    ${untimed ? "" : general ? fold("stats", "\uD65C\uB3D9 \uD1B5\uACC4", hr ? L("\uC2EC\uBC15 \uB370\uC774\uD130 \uAE30\uB85D\uB428") : "", `<div class="mr-stat-grid mr-stat-4">
        ${stat(L("\uCD1D \uC774\uB3D9 \uAC70\uB9AC"), val(km(s.totalDistanceM), "km"), "mr-mid mr-accent", true)}
        ${stat(L("\uD3C9\uADE0 \uC18D\uB3C4"), val(kmh(s.averageSpeedMps), "km/h"), "mr-mid")}
        ${stat(L("\uCD5C\uACE0 \uC18D\uB3C4"), val(kmh(s.totalMaxSpeedMps), "km/h"), "mr-mid")}
        ${stat(L("\uCD5C\uACE0 \uACE0\uB3C4"), val(whole(s.highestElevationM), "m"), "mr-mid")}
        ${stat(L("\uB204\uC801 \uC0C1\uC2B9 \uACE0\uB3C4"), val(whole(s.totalAscentM), "m"), "mr-mid mr-accent")}
        ${stat(L("\uB204\uC801 \uD558\uAC15 \uACE0\uB3C4"), val(whole(s.totalDescentM), "m"), "mr-mid")}
        ${stat(L("\uC804\uCCB4 \uC2DC\uAC04"), time(s.totalElapsedMs), "mr-time")}
        ${stat(L("\uC774\uB3D9 \uC2DC\uAC04"), time(s.movingMs), "mr-time mr-accent")}
        ${stat(L("\uD734\uC2DD \uC2DC\uAC04"), time(s.stopDurationMs), "mr-time mr-rest")}
        ${stat(L("\uC77C\uC2DC\uC815\uC9C0 \uC2DC\uAC04"), time(s.pauseDurationMs), "mr-time mr-muted")}
        ${stat(L("\uAE30\uB85D \uACF5\uBC31 \uC2DC\uAC04"), time(s.gpsGapDurationMs), "mr-time mr-gap")}
      </div>
      ${hr ? `<div class="mr-sub mr-pad-sm mr-row"><div class="mr-h2">${icon2("favorite", "mr-err mr-fill")}<div><b class="mr-block">${L("\uC2EC\uBC15\uC218 (HEART RATE)")}</b><span class="mr-small">${L("\uAE30\uB85D \uD30C\uC77C\uC758 \uC2EC\uBC15 \uB370\uC774\uD130")}</span></div></div>
        <div class="mr-right"><b class="mr-block">${esc(F("\uD3C9\uADE0 {0} bpm", hr.avg))}</b><span class="mr-small">${esc(F("\uCD5C\uB300 {0} bpm", hr.max))}</span></div></div>` : ""}`) : `${fold("runs", "\uAC1C\uBCC4 \uB77C\uC774\uB529 \uAD6C\uAC04", F("\uCD1D {0}\uD68C", runs.length), `<div class="mr-runs">${runs.length ? runs.map((r, i) => `<button type="button" class="mr-sub mr-pad-sm mr-row mr-run-item" data-action="open-run" data-run="${i}" aria-haspopup="dialog">
        <div class="mr-h2"><span class="mr-run-no">R${r.index}</span><div><b class="mr-block">${esc(runTitle(r))}</b>
          <span class="mr-small">${esc(F("\uAC70\uB9AC {0}km \xB7 \uD558\uAC15 {1}m \xB7 {2}", km(r.distanceM) ?? "\u2014", whole(r.dropM) ?? "\u2014", formatDuration(r.durationMs)))}</span></div></div>
        <div class="mr-right"><b class="mr-accent mr-block">${kmh(r.maxSpeedMps) ?? "\u2014"} km/h</b><span class="mr-small">${L("\uCD5C\uACE0 \uC18D\uB3C4")}</span></div></button>`).join("") : `<p class="mr-small">${L("\uBD84\uC11D\uB41C \uD65C\uC8FC \uAD6C\uAC04\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.")}</p>`}</div>`)}
    ${fold("stats", "\uB77C\uC774\uB529 \uD1B5\uACC4", hr ? L("\uC2EC\uBC15 \uB370\uC774\uD130 \uAE30\uB85D\uB428") : "", `<div class="mr-stat-grid mr-stat-4">
        ${stat(L("\uCD1D \uC774\uB3D9 \uAC70\uB9AC"), val(km(s.totalDistanceM), "km"), "mr-mid")}
        ${stat(L("\uC2E4\uC81C \uD65C\uC8FC \uAC70\uB9AC"), val(km(s.runDistanceM), "km"), "mr-mid mr-accent", true)}
        ${stat(L("\uCD5C\uACE0 \uC18D\uB3C4"), val(kmh(s.maxSpeedMps), "km/h"), "mr-mid")}
        ${stat(L("\uD3C9\uADE0 \uD65C\uC8FC \uC18D\uB3C4"), val(kmh(s.averageRunSpeedMps), "km/h"), "mr-mid")}
        ${stat(L("\uB204\uC801 \uD558\uAC15 \uACE0\uB3C4"), val(whole(s.descentM), "m"), "mr-mid mr-accent")}
        ${stat(L("\uCD5C\uACE0 \uACE0\uB3C4"), val(whole(s.highestElevationM), "m"), "mr-mid")}
        ${stat(L("\uB77C\uC774\uB529 \uD69F\uC218"), val(s.rideCount, "\uD68C"), "mr-mid")}
        ${stat(L("\uB9AC\uD504\uD2B8 \uD0D1\uC2B9 \uD69F\uC218"), `${val(s.liftCount, "\uD68C")}${s.liftCountEstimated ? `<small class="mr-est" title="${L("GPS \uAE30\uB85D\uC774 \uB04A\uAE34 \uAD6C\uAC04\uC744 \uB9AC\uD504\uD2B8 \uC2B9\uAC15\uC7A5 \uC704\uCE58\uB85C \uCD94\uC815\uD55C \uD0D1\uC2B9")}">${esc(F("\uCD94\uC815 {0}", s.liftCountEstimated))}</small>` : ""}`, "mr-mid mr-warn")}
        ${stat(L("\uC804\uCCB4 \uC774\uC6A9 \uC2DC\uAC04"), time(s.totalElapsedMs), "mr-time")}
        ${stat(L("\uC2E4\uC81C \uD65C\uC8FC \uC2DC\uAC04"), time(s.runDurationMs), "mr-time mr-accent")}
        ${stat(`${L("\uB9AC\uD504\uD2B8 \uD0D1\uC2B9 \uC2DC\uAC04")}${s.liftEstimatedDurationMs ? `<small class="mr-est" title="${esc(F("GPS \uAE30\uB85D\uC774 \uB04A\uAE34 \uAD6C\uAC04\uC744 \uB9AC\uD504\uD2B8 \uC2B9\uAC15\uC7A5 \uC704\uCE58\uB85C \uCD94\uC815\uD55C \uD0D1\uC2B9 \uC2DC\uAC04 {0}", formatDuration(s.liftEstimatedDurationMs)))}">${L(s.liftEstimatedDurationMs >= s.liftDurationMs ? "\uCD94\uC815" : "\uC77C\uBD80 \uCD94\uC815")}</small>` : ""}`, time(s.liftDurationMs), "mr-time mr-warn")}
        ${stat(L("\uD558\uC774\uD06C\uC5C5 \uC2DC\uAC04"), time(s.ascentDurationMs), "mr-time mr-ok")}
        ${stat(L("\uD734\uC2DD \uC2DC\uAC04"), time(s.stopDurationMs), "mr-time mr-rest")}
        ${stat(L("\uBBF8\uD655\uC778 \uC2DC\uAC04"), time(s.unknownDurationMs), "mr-time mr-unknown")}
        ${stat(L("\uC77C\uC2DC\uC815\uC9C0 \uC2DC\uAC04"), time(s.pauseDurationMs), "mr-time mr-muted")}
        ${stat(L("\uAE30\uB85D \uACF5\uBC31 \uC2DC\uAC04"), time(s.gpsGapDurationMs), "mr-time mr-gap")}
      </div>
      ${hr ? `<div class="mr-sub mr-pad-sm mr-row"><div class="mr-h2">${icon2("favorite", "mr-err mr-fill")}<div><b class="mr-block">${L("\uC2EC\uBC15\uC218 (HEART RATE)")}</b><span class="mr-small">${L("\uAE30\uB85D \uD30C\uC77C\uC758 \uC2EC\uBC15 \uB370\uC774\uD130")}</span></div></div>
        <div class="mr-right"><b class="mr-block">${esc(F("\uD3C9\uADE0 {0} bpm", hr.avg))}</b><span class="mr-small">${esc(F("\uCD5C\uB300 {0} bpm", hr.max))}</span></div></div>` : ""}
      <div class="mr-sub mr-pad-sm"><div class="mr-row"><b class="mr-h3-sm">${L("\uC2DC\uAC04 \uBE44\uC728 \uBD84\uC11D")}</b><span class="mr-mono">${shares ? `TOTAL ${formatShortDuration(shares.total)}` : ""}</span></div>
        ${shares ? `<div class="mr-ratio">${shares.items.filter((i) => i.ms > 0).map((i) => `<div style="width:${i.pct}%;background:${SEGMENT_STYLE[i.type].color}" title="${L(SEGMENT_STYLE[i.type].label)} ${i.pct}%"></div>`).join("")}</div>
        <div class="mr-ratio-legend">${shares.items.filter((i) => i.ms > 0).map((i) => `<span><i style="background:${SEGMENT_STYLE[i.type].color}"></i>${L(SEGMENT_STYLE[i.type].label)}${i.type === "LIFT" && s.liftEstimatedDurationMs ? L(s.liftEstimatedDurationMs >= s.liftDurationMs ? "(\uCD94\uC815)" : "(\uCD94\uC815 \uD3EC\uD568)") : ""} ${i.pct}%</span>`).join("")}</div>
        ${s.gpsGapDurationMs ? `<p class="mr-small mr-gap-note">${L("\uAE30\uB85D \uACF5\uBC31\uC740 GPS \uC704\uCE58\uAC00 \uC800\uC7A5\uB418\uC9C0 \uC54A\uC740 \uC2DC\uAC04\uC73C\uB85C, \uD734\uC2DD\xB7\uB300\uAE30\xB7\uAE30\uB85D \uC911\uB2E8 \uB4F1\uC774 \uD3EC\uD568\uB420 \uC218 \uC788\uC2B5\uB2C8\uB2E4.")}</p>` : ""}` : `<p class="mr-small">${L("\uAD6C\uAC04 \uBD84\uC11D \uACB0\uACFC\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.")}</p>`}</div>`)}`}
    <section class="mr-card mr-pad mr-stack-sm">
      <div class="mr-row"><h3 class="mr-h2-text">${L("\uB77C\uC774\uB529 \uBA54\uBAA8")}</h3>${editable ? `<button type="button" class="mr-link" data-action="edit" data-focus-field="memo">${L(memo ? "\uBA54\uBAA8 \uC218\uC815" : "\uBA54\uBAA8 \uCD94\uAC00")}</button>` : ""}</div>
      ${memo ? `<p class="mr-memo">${esc(memo)}</p>` : `<p class="mr-small">${L("\uB4F1\uB85D\uB41C \uBA54\uBAA8\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.")}</p>`}
    </section>
  </main>
  ${openRun2 ? runModal(openRun2) : state.gpsModal ? gpsModal(a, resort, range) : ""}
  ${state.deleteConfirm ? `<div class="mr-modal mr-delete-overlay" data-modal="delete" data-backdrop role="presentation">
    <section class="mr-dialog mr-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="mrDeleteTitle" aria-describedby="mrDeleteMessage">
      <h2 id="mrDeleteTitle">${L("\uC774 \uB77C\uC774\uB529 \uAE30\uB85D\uC744 \uC0AD\uC81C\uD560\uAE4C\uC694?")}</h2>
      <p id="mrDeleteMessage">${L("\uC0AD\uC81C\uD55C \uAE30\uB85D\uC740 \uB418\uB3CC\uB9B4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.")}</p>
      ${state.deleteError ? `<p class="mr-err" role="alert">${esc(L(state.deleteError))}</p>` : ""}
      <div class="mr-delete-actions"><button type="button" class="mr-btn mr-btn-ghost" data-action="delete-cancel" ${state.deleting ? "disabled" : ""}>${L("\uCDE8\uC18C")}</button>
      <button type="button" class="mr-btn mr-btn-danger" data-action="delete-confirm" ${state.deleting ? "disabled" : ""}>${L(state.deleting ? "\uC0AD\uC81C \uC911\u2026" : "\uC0AD\uC81C")}</button></div>
    </section></div>` : ""}
  ${state.gpx ? gpxSheet(state.gpx) : ""}`;
  }
  function editView(a) {
    const d = state.edit;
    const preview = d.photo ? d.photoUrl ||= URL.createObjectURL(d.photo.blob) : null;
    return `${header({ kicker: "EDIT RIDE", title: "\uB77C\uC774\uB529 \uD3B8\uC9D1" })}
  <main class="mr-main mr-main-dock mr-edit">
    ${d.error ? `<section class="mr-card mr-pad mr-alert" role="alert">${icon2("error", "mr-err")}<div><b>${L("\uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4")}</b><p>${esc(L(d.error))}</p></div></section>` : ""}
    <section class="mr-card mr-pad mr-stack-sm">
      <label class="mr-field"><span>${L("\uB77C\uC774\uB529 \uC81C\uBAA9")}</span><input type="text" id="mrEditTitle" data-input="edit-title" maxlength="${RIDE_EDIT_LIMITS.title}" value="${esc(d.title)}" placeholder="${esc(L(a.name))}" autocomplete="off"></label>
      <p class="mr-small">${esc(F("\uBE44\uC6CC \uB450\uBA74 \uC6D0\uB798 \uC81C\uBAA9({0})\uC744 \uC0AC\uC6A9\uD569\uB2C8\uB2E4.", L(a.name)))}</p>
    </section>
    <section class="mr-card mr-pad mr-stack-sm">
      <div class="mr-row"><span class="mr-label mr-muted-label">${L("\uC0AC\uC9C4")}</span><span class="mr-mono">${d.photo ? `${d.photo.width}\xD7${d.photo.height} \xB7 ${esc(formatBytes(d.photo.bytes))}` : L("1\uC7A5")}</span></div>
      <div class="mr-edit-photo">${preview ? `<img src="${preview}" alt="${L("\uB77C\uC774\uB529 \uC0AC\uC9C4 \uBBF8\uB9AC\uBCF4\uAE30")}">` : `<div class="mr-edit-photo-empty">${icon2(d.photoBusy ? "progress_activity" : "add_photo_alternate", d.photoBusy ? "mr-spin" : "")}<span>${L(d.photoBusy ? "\uC0AC\uC9C4 \uC555\uCD95 \uC911\u2026" : "\uB4F1\uB85D\uB41C \uC0AC\uC9C4\uC774 \uC5C6\uC2B5\uB2C8\uB2E4")}</span></div>`}</div>
      <div class="mr-edit-actions">
        <label class="mr-btn mr-btn-ghost${d.photoBusy ? " is-disabled" : ""}">${icon2(d.photo ? "swap_horiz" : "add_photo_alternate")}<span>${L(d.photo ? "\uC0AC\uC9C4 \uAD50\uCCB4" : "\uC0AC\uC9C4 \uCD94\uAC00")}</span>
          <input type="file" accept="image/*" class="mr-sr" data-input="edit-photo" ${d.photoBusy ? "disabled" : ""}></label>
        ${d.photo ? `<button type="button" class="mr-btn mr-btn-ghost" data-action="photo-remove" ${d.photoBusy ? "disabled" : ""}>${icon2("delete")}<span>${L("\uC0AC\uC9C4 \uC0AD\uC81C")}</span></button>` : ""}
      </div>
      <p class="mr-small">${L("\uAE34 \uBCC0 1920px \xB7 500KB \uC774\uD558\uB85C \uC555\uCD95\uD574 \uC774 \uAE30\uAE30\uC5D0\uB9CC \uC800\uC7A5\uD569\uB2C8\uB2E4.")}</p>
    </section>
    <section class="mr-card mr-pad mr-stack-sm">
      <label class="mr-field"><span class="mr-row">${L("\uB77C\uC774\uB529 \uBA54\uBAA8")}<span class="mr-mono" data-memo-count>${d.memo.length}/${RIDE_EDIT_LIMITS.memo}</span></span>
      <textarea id="mrEditMemo" data-input="edit-memo" maxlength="${RIDE_EDIT_LIMITS.memo}" rows="6" placeholder="${L("\uC124\uC9C8, \uD568\uAED8 \uD0C4 \uC0AC\uB78C, \uAE30\uC5B5\uD560 \uB0B4\uC6A9\uC744 \uC801\uC5B4 \uB450\uC138\uC694.")}">${esc(d.memo)}</textarea></label>
    </section>
  </main>
  <footer class="mr-dock mr-dock-2">
    <button type="button" class="mr-btn mr-btn-ghost" data-action="back" ${d.saving ? "disabled" : ""}>${L("\uCDE8\uC18C")}</button>
    <button type="button" class="mr-btn mr-btn-primary" data-action="save-edit" ${d.saving || d.photoBusy ? "disabled" : ""}>${L(d.saving ? "\uC800\uC7A5 \uC911\u2026" : "\uC800\uC7A5")}</button>
  </footer>`;
  }
  function openEdit(field) {
    const a = state.mapActivity;
    if (state.view !== "detail" || !a || !canEditRideActivity(a, currentUserId())) return;
    const e = editOf(a);
    state.edit = {
      activityId: a.id,
      title: e?.title || "",
      memo: e?.memo || "",
      photo: e?.photo || null,
      photoUrl: null,
      dirty: false,
      saving: false,
      photoBusy: false,
      error: null,
      focus: field || "title"
    };
    state.detailScroll = screen.scrollTop;
    go("edit");
  }
  function dropEdit() {
    if (state.edit?.photoUrl) URL.revokeObjectURL(state.edit.photoUrl);
    state.edit = null;
  }
  async function choosePhoto(file) {
    const d = state.edit;
    if (!d || !file) return;
    d.photoBusy = true;
    d.error = null;
    await render({ focus: false });
    try {
      const photo = await compressRidePhoto(file);
      if (state.edit !== d) return;
      if (d.photoUrl) URL.revokeObjectURL(d.photoUrl);
      d.photo = photo;
      d.photoUrl = null;
      d.dirty = true;
    } catch (error) {
      if (state.edit === d) d.error = error?.code ? error.message : "\uC0AC\uC9C4\uC744 \uCC98\uB9AC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.";
    } finally {
      if (state.edit === d) {
        d.photoBusy = false;
        await render({ focus: false });
      }
    }
  }
  async function saveEdit() {
    const d = state.edit;
    if (!d || d.saving || d.photoBusy) return;
    d.saving = true;
    d.error = null;
    await render({ focus: false });
    try {
      await saveRideActivityEdit(d.activityId, { title: d.title, memo: d.memo, photo: d.photo }, { userId: currentUserId() });
      dropEdit();
      state.activities = null;
      state.view = "detail";
      await render({ focus: false });
      screen.scrollTop = state.detailScroll ?? 0;
      screen.querySelector('[data-action="edit"]')?.focus({ preventScroll: true });
    } catch (error) {
      console.warn("MY RIDE edit save failed:", error?.name || "unknown");
      if (state.edit !== d) return;
      d.saving = false;
      d.error = error?.name === "NotAllowedError" ? "\uB2E4\uB978 \uACC4\uC815\uC758 \uAE30\uB85D\uC740 \uD3B8\uC9D1\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4." : error?.name === "QuotaExceededError" ? "\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC774 \uBD80\uC871\uD569\uB2C8\uB2E4." : "\uAE30\uAE30 \uC800\uC7A5\uC18C\uC5D0 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.";
      await render({ focus: false });
    }
  }
  function leaveEdit() {
    const d = state.edit;
    if (d?.saving || d?.photoBusy) return true;
    if (d?.dirty && !window.confirm(L("\uC800\uC7A5\uD558\uC9C0 \uC54A\uC740 \uBCC0\uACBD \uC0AC\uD56D\uC774 \uC788\uC2B5\uB2C8\uB2E4. \uD3B8\uC9D1\uC744 \uC885\uB8CC\uD560\uAE4C\uC694?"))) return true;
    dropEdit();
    state.view = "detail";
    void render({ focus: false }).then(() => {
      screen.scrollTop = state.detailScroll ?? 0;
      screen.querySelector('[data-action="edit"]')?.focus({ preventScroll: true });
    });
    return true;
  }
  function shareView() {
    const c = state.share;
    return `${header({ kicker: "SHARE CARD", title: "SNS \uACF5\uC720 \uCE74\uB4DC" })}
  <main class="mr-main mr-main-dock mr-share">
    <figure class="mr-share-preview">${c.url ? `<img src="${c.url}" alt="${L("\uACF5\uC720 \uCE74\uB4DC \uBBF8\uB9AC\uBCF4\uAE30 (1080\xD71920)")}">` : c.error ? `<div class="mr-share-wait">${icon2("error", "mr-err")}<span>${esc(L(c.error))}</span></div>` : `<div class="mr-share-wait"><span class="mr-share-progress-label">${esc(L("\uCE74\uB4DC \uB370\uC774\uD130\uB97C \uC900\uBE44\uD558\uB294 \uC911\u2026"))}</span><div class="mr-share-progress" role="progressbar" aria-label="${esc(L("\uACF5\uC720 \uCE74\uB4DC \uC0DD\uC131 \uC9C4\uD589\uB960"))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${c.progress}"><span style="width:${c.progress}%"></span></div><span class="mr-share-progress-value">${c.progress}%</span></div>`}</figure>
    <p class="mr-small mr-share-note" role="status">${esc(L(c.status || "\uCE74\uB4DC\uB294 \uC774 \uAE30\uAE30\uC5D0\uC11C\uB9CC \uB9CC\uB4E4\uC5B4\uC9C0\uBA70 \uC11C\uBC84\uC5D0 \uC62C\uB77C\uAC00\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4."))}</p>
  </main>
  <footer class="mr-dock mr-dock-2">
    <button type="button" class="mr-btn mr-btn-ghost" data-action="card-save" ${c.url && !c.busy ? "" : "disabled"}>${icon2("download")}<span>${L("\uC774\uBBF8\uC9C0 \uC800\uC7A5")}</span></button>
    <button type="button" class="mr-btn mr-btn-primary" data-action="card-share" ${c.url && !c.busy ? "" : "disabled"}>${icon2("share")}<span>${L("\uACF5\uC720")}</span></button>
  </footer>`;
  }
  var nativePlugins = {};
  function nativePlugin(name) {
    const cap = typeof window !== "undefined" ? window.Capacitor : null;
    if (!cap?.isNativePlatform?.()) return null;
    nativePlugins[name] ||= cap.registerPlugin ? cap.registerPlugin(name) : cap.Plugins?.[name] || null;
    return nativePlugins[name];
  }
  var blobBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  function cardFileName(a) {
    const d = new Date(activityDate(a));
    const day = Number.isFinite(d.getTime()) ? `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}` : "ride";
    return `powderline-ride-${day}-${String(a.id).replace(/[^a-z0-9]/gi, "").slice(-6) || "card"}.png`;
  }
  function shareProgress(percent) {
    if (!state.share) return;
    const value = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    state.share.progress = value;
    const bar = screen?.querySelector(".mr-share-progress");
    const fill = bar?.querySelector("span");
    const valueEl = screen?.querySelector(".mr-share-progress-value");
    if (bar) bar.setAttribute("aria-valuenow", String(value));
    if (fill) fill.style.width = `${value}%`;
    if (valueEl) valueEl.textContent = `${value}%`;
  }
  var lastShareTiming = null;
  var nextFrame = () => new Promise((resolve) => typeof requestAnimationFrame === "function" ? requestAnimationFrame(() => resolve()) : setTimeout(resolve, 0));
  async function openShare() {
    const a = state.mapActivity;
    if (state.view !== "detail" || !a || !canEditRideActivity(a, currentUserId())) return;
    if (state.share) return;
    state.detailScroll = screen.scrollTop;
    const c = {
      activityId: a.id,
      blob: null,
      url: null,
      busy: true,
      error: null,
      status: null,
      progress: 0,
      fileName: cardFileName(a),
      base64: null,
      cacheUri: null
    };
    state.share = c;
    go("share");
    const started = performance.now();
    const timing = {};
    try {
      await nextFrame();
      const d = derived(a);
      const points = a.tracks.flatMap((track) => track.points);
      const edit = editOf(a);
      const data = {
        activity: a,
        title: shownTitle(a),
        memo: edit?.memo || null,
        photo: edit?.photo?.blob || null,
        resort: resortOf(a),
        series: d.series,
        timeline: d.timeline,
        bearing: window.PowderlineAutoBearing?.elevationBearing(points)?.bearing ?? 0
      };
      timing.prepare = Math.round(performance.now() - started);
      shareProgress(25);
      await nextFrame();
      const canvas = await renderShareCard(data, void 0, timing);
      if (state.share !== c) return;
      shareProgress(75);
      await nextFrame();
      shareProgress(85);
      const pngStart = performance.now();
      const blob = await shareCardBlob(canvas);
      timing.png = Math.round(performance.now() - pngStart);
      timing.total = Math.round(performance.now() - started);
      lastShareTiming = { ...timing };
      console.info("MY RIDE share card ms", JSON.stringify(timing));
      if (state.share !== c) return;
      shareProgress(100);
      await nextFrame();
      Object.assign(c, { blob, url: URL.createObjectURL(blob), busy: false });
    } catch (error) {
      console.warn("MY RIDE share card failed:", error?.name || "unknown");
      if (state.share === c) Object.assign(c, { busy: false, error: "\uACF5\uC720 \uCE74\uB4DC\uB97C \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4." });
    }
    if (state.share === c && state.view === "share") void render({ focus: false });
  }
  function dropShare() {
    if (state.share?.url) URL.revokeObjectURL(state.share.url);
    state.share = null;
  }
  function leaveShare() {
    dropShare();
    state.view = "detail";
    void render({ focus: false }).then(() => {
      screen.scrollTop = state.detailScroll ?? 0;
      screen.querySelector('[data-action="share"]')?.focus({ preventScroll: true });
    });
    return true;
  }
  function shareStatus(text) {
    if (!state.share) return;
    state.share.status = text;
    const el = screen.querySelector(".mr-share-note");
    if (el) el.textContent = text;
  }
  function downloadCard(c) {
    const link = Object.assign(document.createElement("a"), { href: c.url, download: c.fileName });
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  async function saveCard() {
    const c = state.share;
    if (!c?.blob || c.busy) return;
    const fs = nativePlugin("Filesystem");
    try {
      if (fs) {
        c.busy = true;
        setShareButtonsBusy(true);
        await fs.requestPermissions?.().catch(() => null);
        c.base64 ||= await blobBase64(c.blob);
        await fs.writeFile({ path: `POWDERLINE/${c.fileName}`, data: c.base64, directory: "DOCUMENTS", recursive: true });
        shareStatus(`\uBB38\uC11C/POWDERLINE \uD3F4\uB354\uC5D0 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4. (${c.fileName})`);
      } else {
        downloadCard(c);
        shareStatus("\uC774\uBBF8\uC9C0\uB97C \uB2E4\uC6B4\uB85C\uB4DC\uD588\uC2B5\uB2C8\uB2E4.");
      }
    } catch (error) {
      console.warn("MY RIDE card save failed:", error?.message || error?.name || "unknown");
      shareStatus("\uC774\uBBF8\uC9C0\uB97C \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.");
    } finally {
      c.busy = false;
      setShareButtonsBusy(false);
    }
  }
  function setShareButtonsBusy(busy) {
    screen?.querySelectorAll('[data-action="card-save"], [data-action="card-share"]').forEach((button) => {
      button.disabled = busy || !state.share?.url;
    });
  }
  async function sendCard() {
    const c = state.share;
    if (!c?.blob || c.busy) return;
    const share = nativePlugin("Share"), fs = nativePlugin("Filesystem");
    const title = "POWDERLINE MY RIDING";
    try {
      if (share && fs) {
        c.busy = true;
        setShareButtonsBusy(true);
        if (!c.cacheUri) {
          c.base64 ||= await blobBase64(c.blob);
          c.cacheUri = (await fs.writeFile({ path: c.fileName, data: c.base64, directory: "CACHE" })).uri;
        }
        await share.share({ title, dialogTitle: L("\uACF5\uC720 \uCE74\uB4DC \uBCF4\uB0B4\uAE30"), files: [c.cacheUri] });
        return;
      }
      const file = new File([c.blob], c.fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return;
      }
      downloadCard(c);
      shareStatus("\uC774 \uBE0C\uB77C\uC6B0\uC800\uB294 \uC774\uBBF8\uC9C0 \uACF5\uC720\uB97C \uC9C0\uC6D0\uD558\uC9C0 \uC54A\uC544 \uC774\uBBF8\uC9C0\uB97C \uB2E4\uC6B4\uB85C\uB4DC\uD588\uC2B5\uB2C8\uB2E4.");
    } catch (error) {
      if (error?.name === "AbortError" || /cancel/i.test(error?.message || "")) return;
      console.warn("MY RIDE card share failed:", error?.message || error?.name || "unknown");
      shareStatus("\uACF5\uC720\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.");
    } finally {
      c.busy = false;
      setShareButtonsBusy(false);
    }
  }
  function fold(key, title, meta, body) {
    const open2 = state.folds[key];
    return `<section class="mr-card mr-pad mr-stack-sm mr-fold" data-fold="${key}">
    <div class="mr-row"><div class="mr-h2"><h3 class="mr-h2-text">${esc(L(title))}</h3>${meta ? `<span class="mr-mono">${esc(meta)}</span>` : ""}</div>
      <button type="button" class="mr-fold-btn" data-action="fold" data-fold-key="${key}" aria-expanded="${open2}" aria-controls="mrFold-${key}">${L(open2 ? "\uC811\uAE30" : "\uC0C1\uC138\uBCF4\uAE30")}${icon2(open2 ? "expand_less" : "expand_more")}</button></div>
    <div class="mr-fold-body mr-stack" id="mrFold-${key}"${open2 ? "" : " hidden"}>${body}</div>
  </section>`;
  }
  function toggleFold(button) {
    const key = button.dataset.foldKey, open2 = !state.folds[key];
    state.folds[key] = open2;
    screen.querySelector(`#mrFold-${key}`).hidden = !open2;
    button.setAttribute("aria-expanded", String(open2));
    button.innerHTML = `${L(open2 ? "\uC811\uAE30" : "\uC0C1\uC138\uBCF4\uAE30")}${icon2(open2 ? "expand_less" : "expand_more")}`;
  }
  function chartsBlock(c, s, range) {
    const maxSpeed = s.sportKind === "general" ? s.totalMaxSpeedMps : s.maxSpeedMps;
    return `<div class="mr-charts" data-charts>
    <div class="mr-readout" data-readout aria-live="polite">${L("\uC2DC\uAC01 \xB7 \uACE0\uB3C4 \xB7 \uC18D\uB3C4")}</div>
    <div class="mr-chart-grid">
      <div class="mr-chart-row"><div class="mr-row"><b>${L("\uACE0\uB3C4")}</b><span class="mr-mono mr-accent">${range ? `${whole(range.min)}m \u2013 ${whole(range.max)}m` : "\u2014"}</span></div>${chart(c.series, "elevation", c.x0, c.x1, c.timeline, c.activity, { fill: true })}</div>
      <div class="mr-chart-row"><div class="mr-row"><b>${L("\uC18D\uB3C4")}</b><span class="mr-mono mr-ok">${maxSpeed != null ? `MAX ${kmh(maxSpeed)} km/h` : "\u2014"}</span></div>${chart(c.series, "speed", c.x0, c.x1, c.timeline, c.activity)}</div>
    </div></div>`;
  }
  function gpsArea(activity, { slot, chartContext, summary, range, place }) {
    return `<div class="mr-gps-area">
    <div class="mr-map-slot" data-map-slot="${slot}">${routeSvg(activity, { w: 400, h: 220 })}</div>
    <div class="mr-gps-location"><span>${esc(L(place || "\uC704\uCE58 \uBBF8\uD655\uC778"))}${range ? ` \xB7 PEAK ${whole(range.max)}m \u2192 BASE ${whole(range.min)}m` : ""}</span>
      <button type="button" class="mr-dialog-close" data-action="map-fit" aria-label="${L("\uACBD\uB85C \uC804\uCCB4 \uBCF4\uAE30")}" title="${L("\uACBD\uB85C \uC804\uCCB4 \uBCF4\uAE30")}">${icon2("fit_screen")}</button></div>
    ${chartContext ? chartsBlock(chartContext, summary, range) : ""}
  </div>`;
  }
  function gpsModal(activity, resort, range) {
    return `<div class="mr-modal mr-gps-overlay" data-backdrop data-modal="gps" role="presentation">
    <section class="mr-dialog mr-gps-dialog" role="dialog" aria-modal="true" aria-labelledby="mrGpsTitle">
      <header class="mr-dialog-head"><h2 id="mrGpsTitle" tabindex="-1">${L("GPS \uACBD\uB85C")}</h2></header>
      ${legend(activity)}
      ${gpsArea(activity, { slot: "ride", chartContext: state.chart, summary: activity.summary || {}, range, place: resort?.name })}
    </section></div>`;
  }
  function runSlice(a, r) {
    const { trackIndex, start, end } = r.range, track = a.tracks[trackIndex];
    const points = track.points.slice(start, end + 1);
    const breaks = track.breaks.filter((b) => b.afterPointIndex >= start && b.afterPointIndex < end).map((b) => ({ ...b, afterPointIndex: b.afterPointIndex - start }));
    return {
      ...a,
      id: `${a.id}#run${r.index}`,
      tracks: [{ ...track, points, breaks }],
      segments: [{ type: "RUN", trackIndex: 0, startPoint: 0, endPoint: points.length - 1, method: "descent_merge_v4", liftId: null }]
    };
  }
  var compactDuration = (ms) => {
    if (ms == null || !Number.isFinite(ms)) return "\u2014";
    const t = Math.round(ms / 1e3), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
  };
  function runModal(r) {
    const tile = (label, value, cls = "") => `<div><span>${label}</span><b class="${cls}">${value}</b></div>`;
    const slice = runSlice(state.mapActivity, r);
    const d = derived(slice);
    const xs = d.series.map((p) => p.x);
    state.runChart = d.series.length ? { series: d.series, x0: Math.min(...xs), x1: Math.max(...xs), timeline: d.timeline, activity: slice, root: ".mr-run-dialog" } : null;
    const z = slice.tracks[0].points.map((q) => q.elevationM).filter((v) => v != null && Number.isFinite(v));
    return `<div class="mr-modal mr-gps-overlay" data-backdrop data-modal="run" role="presentation">
    <section class="mr-dialog mr-gps-dialog mr-run-dialog" role="dialog" aria-modal="true" aria-labelledby="mrRunTitle">
      <header class="mr-dialog-head"><h2 id="mrRunTitle" tabindex="-1"><span class="mr-run-no">R${r.index}</span>${esc(runTitle(r))}</h2></header>
      ${gpsArea(slice, {
      slot: "run",
      chartContext: state.runChart,
      summary: { maxSpeedMps: r.maxSpeedMps },
      range: z.length ? { min: Math.min(...z), max: Math.max(...z) } : null,
      place: resortOf(state.mapActivity)?.name
    })}
      <div class="mr-key-stats mr-run-stats">
        ${tile(LS("\uAC70\uB9AC"), val(km(r.distanceM), "km"), "mr-accent")}
        ${tile(LS("\uC18C\uC694 \uC2DC\uAC04"), esc(compactDuration(r.durationMs)))}
        ${tile(LS("\uCD5C\uACE0 \uC18D\uB3C4"), val(kmh(r.maxSpeedMps), "km/h"))}
        ${tile(LS("\uD3C9\uADE0 \uC18D\uB3C4"), val(kmh(r.averageSpeedMps), "km/h"))}
        ${tile(LS("\uD558\uAC15 \uACE0\uB3C4"), val(whole(r.descentM), "m"))}
      </div>
    </section></div>`;
  }
  async function render({ focus = true } = {}) {
    if (!screen || screen.hidden) return;
    let html;
    try {
      if (state.view === "import") html = importView();
      else if (state.view === "share") {
        if (!state.share) {
          state.view = "detail";
          return render({ focus });
        }
        html = shareView();
      } else if (state.view === "edit") {
        const activity = state.edit && ((await loadActivities()).find((a) => a.id === state.edit.activityId) || await ownedActivity(state.edit.activityId));
        if (!activity) {
          dropEdit();
          state.view = "list";
          return render({ focus });
        }
        html = editView(activity);
      } else if (state.view === "detail") {
        const activity = (await loadActivities()).find((a) => a.id === state.detailId) || await ownedActivity(state.detailId);
        if (!activity) {
          state.view = "list";
          return render({ focus });
        }
        html = detailView(activity);
        state.mapActivity = activity;
        queueAnalysis(activity);
      } else {
        const all = await loadActivities();
        html = listView(all);
        all.forEach((activity) => queueAnalysis(activity));
      }
    } catch (error) {
      console.warn("MY RIDE render failed:", error);
      html = `${header({ kicker: "MY RIDE", title: "\uB0B4 \uB77C\uC774\uB529 \uAE30\uB85D" })}<main class="mr-main"><section class="mr-card mr-pad mr-alert" role="alert">${icon2("error", "mr-err")}<div><b>${L("\uAE30\uAE30 \uC800\uC7A5\uC18C\uB97C \uC5F4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.")}</b><p>${L("\uBE0C\uB77C\uC6B0\uC800 \uC800\uC7A5 \uACF5\uAC04 \uC124\uC815\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.")}</p></div></section></main>`;
    }
    if (screen.hidden) return;
    const searching = document.activeElement?.dataset?.input === "query";
    const previousScroll = screen.scrollTop;
    screen.innerHTML = html;
    screen.dataset.view = state.view;
    placeMap();
    if (searching) {
      const q = screen.querySelector('[data-input="query"]');
      q?.focus();
      q?.setSelectionRange(q.value.length, q.value.length);
    } else if (state.runModal != null) screen.querySelector("#mrRunTitle")?.focus({ preventScroll: true });
    else if (state.gpsModal) screen.querySelector("#mrGpsTitle")?.focus({ preventScroll: true });
    else if (focus && state.view === "edit") {
      screen.scrollTop = 0;
      screen.querySelector(state.edit?.focus === "memo" ? "#mrEditMemo" : "#mrEditTitle")?.focus({ preventScroll: false });
    } else if (focus) {
      screen.scrollTop = 0;
      screen.querySelector("#mrTitle")?.focus({ preventScroll: true });
    }
    if (!focus && (state.view === "detail" || state.view === "edit")) screen.scrollTop = previousScroll;
    void refreshEntry();
  }
  function placeMap() {
    if (state.view !== "detail" || !state.mapActivity) return;
    const runSlot = screen.querySelector('[data-map-slot="run"]');
    const run = runSlot && state.runModal != null ? derived(state.mapActivity).runs[state.runModal] : null;
    if (run) show(runSlot, state.mapActivity, { range: run.range });
    else if (state.gpsModal && show(screen.querySelector('[data-map-slot="ride"]'), state.mapActivity)) {
      const activity = state.mapActivity;
      void loadEstimatedLifts(activity).then((extras) => {
        setExtras(activity.id, extras);
        if (state.gpsModal && state.runModal == null && state.lastCursor?.c === state.chart && state.mapActivity?.id === activity.id)
          showAt(state.lastCursor.t, { c: state.chart });
      });
    }
  }
  var hm2 = (t) => new Date(t).toTimeString().slice(0, 8);
  function showAt(t, { exact = false, c = activeChart() } = {}) {
    if (!c || !Number.isFinite(t)) return;
    state.lastCursor = { t, c };
    const entry = timelineAt(c.timeline, t);
    const hit = sampleAt(c.series, t);
    const plain = !c.timeline.length;
    const measured = Boolean((plain || entry?.measured) && hit?.sample && !hit.gap);
    const x = measured && !exact ? hit.sample.x : t;
    const at = Math.min(1, Math.max(0, (x - c.x0) / Math.max(c.x1 - c.x0, 1)));
    const root = screen.querySelector(c.root) || screen;
    root.querySelectorAll(".mr-chart-box .mr-cursor").forEach((cursor) => {
      cursor.hidden = false;
      cursor.style.left = `${(at * 100).toFixed(2)}%`;
      cursor.style.borderLeftColor = SEGMENT_STYLE[entry?.type || (plain ? "RUN" : "UNKNOWN")].color;
    });
    const out = root.querySelector("[data-readout]");
    if (out && (entry || plain)) {
      const inferred = !measured;
      const kind = inferred ? `<em class="mr-kind is-est">${L("\uCD94\uC815 \uC704\uCE58\xB7\uAC12")}</em>` : `<em class="mr-kind">${L("\uC2E4\uC81C \uAE30\uB85D")}</em>`;
      const z = inferred ? displayValueAt(c.series, "elevation", t, { interpolate: true }) : hit.sample.elevation;
      const speed = inferred ? displayValueAt(c.series, "speed", t, { interpolate: true }) : hit.sample.speed;
      const values = `<span>${esc(hm2(t))}</span><span>${L("\uACE0\uB3C4")} <b>${z == null ? "\u2014" : `${esc(whole(z))} m`}</b></span><span>${L("\uC18D\uB3C4")} <b>${speed == null ? "\u2014" : `${esc(kmh(speed))} km/h`}</b></span>`;
      if (!entry) out.innerHTML = `${kind}${values}`;
      else {
        const style = SEGMENT_STYLE[entry.type];
        out.innerHTML = `<b class="mr-seg"><i style="background:${style.color}"></i>${esc(style.label)}</b>${kind}
      <span class="mr-seg-time">${esc(hm2(entry.t0))}\u2013${esc(hm2(entry.t1))} \xB7 ${esc(formatDuration(entry.t1 - entry.t0))}</span>${values}`;
      }
    }
    const fixes = derived(c.activity).fixes;
    let position = null;
    if (measured) {
      let lo = 0, hi = fixes.length - 1;
      while (hi - lo > 1) {
        const mid = lo + hi >> 1;
        if (fixes[mid].t <= x) lo = mid;
        else hi = mid;
      }
      const f = Math.abs(fixes[lo].t - x) <= Math.abs(fixes[hi].t - x) ? fixes[lo] : fixes[hi];
      if (f && Math.abs(f.t - x) <= 12e4) position = [f.lng, f.lat];
    } else if (entry) {
      const part = entry.estimated && derived(c.activity).extras?.find((e) => e.t0 === entry.t0 && e.t1 === entry.t1);
      if (part?.coords?.length > 1) {
        const coords = part.coords, lengths = [0];
        for (let i2 = 1; i2 < coords.length; i2++) lengths.push(lengths[i2 - 1] + meters2({ lng: coords[i2 - 1][0], lat: coords[i2 - 1][1] }, { lng: coords[i2][0], lat: coords[i2][1] }));
        const target = lengths.at(-1) * Math.max(0, Math.min(1, (t - entry.t0) / Math.max(1, entry.t1 - entry.t0)));
        let i = 1;
        while (i < lengths.length - 1 && lengths[i] < target) i++;
        const f = (target - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1]);
        position = coords[i - 1].map((v, axis) => v + (coords[i][axis] - v) * f).slice(0, 2);
      } else if (!entry.estimated) {
        const before = [...fixes].reverse().find((f) => f.t <= entry.t0), after = fixes.find((f) => f.t >= entry.t1);
        if (before && after && entry.t1 > entry.t0) {
          const f = Math.max(0, Math.min(1, (t - entry.t0) / (entry.t1 - entry.t0)));
          position = [before.lng + (after.lng - before.lng) * f, before.lat + (after.lat - before.lat) * f];
        }
      }
    }
    if (!position) {
      const last = [...fixes].reverse().find((f) => f.t <= t);
      if (last) position = [last.lng, last.lat];
    }
    setCursor(position);
  }
  var activeChart = () => state.runModal != null ? state.runChart : state.gpsModal ? state.chart : null;
  function moveCursor(box, clientX) {
    const c = box.closest(".mr-run-dialog") ? state.runChart : state.chart;
    if (!c) return;
    const rect = box.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(rect.width, 1)));
    showAt(c.x0 + f * (c.x1 - c.x0), { c });
  }
  setSelectHandler((properties) => {
    const t0 = Number(properties.t0), t1 = Number(properties.t1);
    if (Number.isFinite(t0) && Number.isFinite(t1)) showAt((t0 + t1) / 2, { exact: properties.estimated === true || properties.estimated === "true" });
  });
  async function loadEstimatedLifts(a) {
    const d = derived(a);
    if (d.extras) return d.extras;
    const rides = d.timeline.filter((e) => e.estimated && e.liftId);
    if (!rides.length) {
      d.extras = [];
      return d.extras;
    }
    let features = [];
    try {
      features = (await loadLiftReference(a)).liftGeojson?.features || [];
    } catch {
    }
    const byId = new Map(features.map((feature) => [String(feature.properties?.id), feature]));
    d.extras = rides.map((e) => {
      const geometry = byId.get(e.liftId)?.geometry;
      const coordinates = geometry?.type === "LineString" ? geometry.coordinates : geometry?.type === "MultiLineString" ? geometry.coordinates.reduce((x, y) => y.length > x.length ? y : x, []) : null;
      const points = a.tracks[e.trackIndex].points;
      const coords = coordinates && clipLiftLine(coordinates, points[e.startPoint], points[e.endPoint]);
      return coords && coords.length > 1 ? { type: "LIFT", coords, t0: e.t0, t1: e.t1, estimated: true } : null;
    }).filter(Boolean);
    return d.extras;
  }
  function openRun(index) {
    const run = state.mapActivity && derived(state.mapActivity).runs[index];
    if (!run || state.view !== "detail") return;
    screen.querySelector(".mr-modal")?.remove();
    state.detailScroll = screen.scrollTop;
    state.beforeRunCamera = camera();
    state.beforeRunCursor = state.lastCursor?.c === state.chart ? state.lastCursor.t : null;
    state.runModal = index;
    screen.insertAdjacentHTML("beforeend", runModal(run));
    placeMap();
    screen.querySelector("#mrRunTitle")?.focus({ preventScroll: true });
  }
  function closeRun() {
    if (state.runModal == null) return false;
    const index = state.runModal;
    state.runModal = null;
    state.runChart = null;
    setCursor(null);
    park();
    screen.querySelector(".mr-modal")?.remove();
    restoreCamera(state.beforeRunCamera);
    state.beforeRunCamera = null;
    if (state.gpsModal && state.beforeRunCursor != null) showAt(state.beforeRunCursor, { c: state.chart });
    state.beforeRunCursor = null;
    screen.scrollTop = state.detailScroll;
    screen.querySelector(`[data-run="${index}"]`)?.focus({ preventScroll: true });
    return true;
  }
  function openGps() {
    if (state.view !== "detail" || !state.mapActivity || state.gpsModal) return;
    state.detailScroll = screen.scrollTop;
    state.gpsModal = true;
    const activity = state.mapActivity;
    screen.insertAdjacentHTML("beforeend", gpsModal(activity, resortOf(activity), elevationRange(activity)));
    placeMap();
    if (state.lastCursor?.c === state.chart) showAt(state.lastCursor.t, { c: state.chart });
    screen.querySelector("#mrGpsTitle")?.focus({ preventScroll: true });
  }
  function closeGps() {
    if (!state.gpsModal) return false;
    state.gpsModal = false;
    setCursor(null);
    park();
    screen.querySelector('.mr-modal[data-modal="gps"]')?.remove();
    screen.scrollTop = state.detailScroll;
    screen.querySelector('[data-action="open-gps"]')?.focus({ preventScroll: true });
    return true;
  }
  function open(origin, detailId = null) {
    if (!screen) return;
    state.returnFocus = origin || document.activeElement;
    state.view = detailId ? "detail" : "list";
    if (detailId) Object.assign(state, { detailId, pending: null });
    state.openedView = document.body.dataset.mobileView;
    preloadShareCardAssets();
    screen.hidden = false;
    document.body.classList.add("my-ride-open");
    void render();
    if (state.view === "list" && !garminJustSettled) void refreshGarminConnection();
    garminJustSettled = false;
  }
  var garminJustSettled = false;
  function close() {
    if (!screen || screen.hidden) return;
    screen.hidden = true;
    destroy();
    state.runModal = null;
    state.gpsModal = false;
    state.mapActivity = null;
    state.chart = null;
    screen.replaceChildren();
    state.pending = null;
    state.deleteConfirm = false;
    state.deleting = false;
    state.deleteError = null;
    state.gpx = null;
    dropEdit();
    dropShare();
    revokePhotoUrls();
    state.activities = null;
    document.body.classList.remove("my-ride-open");
    state.returnFocus?.focus?.({ preventScroll: true });
    void refreshEntry();
  }
  function go(view, extra = {}) {
    Object.assign(state, { runModal: null, gpsModal: false, gpx: null }, extra, { view });
    void render();
  }
  var GPX_TYPE = "application/gpx+xml";
  var kbText = (bytes) => !Number.isFinite(Number(bytes)) ? "" : Number(bytes) < 1024 * 1024 ? `${Math.max(0.1, Number(bytes) / 1024).toFixed(1)} KB` : `${(Number(bytes) / 1024 / 1024).toFixed(1)} MB`;
  function gpxSheet(g) {
    const busy = Boolean(g.busy);
    if (g.done) {
      return `<div class="mr-modal mr-delete-overlay" data-modal="gpx" data-backdrop role="presentation">
    <section class="mr-dialog mr-delete-dialog mr-gpx-dialog" role="dialog" aria-modal="true" aria-labelledby="mrGpxTitle" aria-describedby="mrGpxDone">
      <h2 id="mrGpxTitle">${L("GPX \uD30C\uC77C\uC744 \uC800\uC7A5\uD588\uC2B5\uB2C8\uB2E4.")}</h2>
      <div id="mrGpxDone" class="mr-gpx-done" role="status">
        <p class="mr-gpx-file">${esc(g.done.fileName)}</p>
        <p class="mr-small">${L("\uC704\uCE58")}: ${esc(L(g.done.location))}${g.done.bytes ? ` \xB7 ${L("\uD06C\uAE30")}: ${esc(kbText(g.done.bytes))}` : ""}</p>
      </div>
      <div class="mr-delete-actions"><button type="button" class="mr-btn mr-btn-ghost mr-gpx-save" data-action="gpx-cancel">${L("\uD655\uC778")}</button></div>
    </section></div>`;
    }
    return `<div class="mr-modal mr-delete-overlay" data-modal="gpx" data-backdrop role="presentation">
    <section class="mr-dialog mr-delete-dialog mr-gpx-dialog" role="dialog" aria-modal="true" aria-labelledby="mrGpxTitle" aria-describedby="mrGpxFile">
      <h2 id="mrGpxTitle">${L("GPX \uACBD\uB85C \uB0B4\uBCF4\uB0B4\uAE30")}</h2>
      <p id="mrGpxFile" class="mr-gpx-file">${esc(g.fileName)}</p>
      ${g.error ? `<p class="mr-err" role="alert">${esc(L(g.error))}</p>` : ""}
      ${g.ready && g.shareMode === "none" ? `<p class="mr-small mr-gpx-note">${esc(L(GPX_WEB_SHARE_UNSUPPORTED))}</p>` : ""}
      <div class="mr-delete-actions"><button type="button" class="mr-btn mr-btn-ghost" data-action="gpx-cancel" ${busy ? "disabled" : ""}>${L("\uCDE8\uC18C")}</button>
      ${g.ready ? `<button type="button" class="mr-btn mr-btn-ghost" data-action="gpx-share" ${busy || g.shareMode === "none" ? 'disabled aria-disabled="true"' : ""}>${L("\uACF5\uC720")}</button>` : ""}
      <button type="button" class="mr-btn mr-btn-ghost mr-gpx-save" data-action="gpx-save" ${busy ? "disabled" : ""}>${L(busy ? "\uCC98\uB9AC \uC911\u2026" : "\uD30C\uC77C \uC800\uC7A5")}</button></div>
    </section></div>`;
  }
  async function gpxForDetail() {
    const activity = state.view === "detail" ? await ownedActivity(state.detailId) : null;
    if (!activity) return null;
    const title = shownTitle(activity);
    const content = rideActivityToGpx(activity, { title });
    if (!content) return null;
    const d = new Date(activityDate(activity));
    const day = Number.isFinite(d.getTime()) ? `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}` : "ride";
    const shareName = `powderline-ride-${day}-${String(activity.id).replace(/[^a-z0-9]/gi, "").slice(-6) || "gpx"}.gpx`;
    return { content, fileName: rideGpxFileName(title, activity.startedAt || activity.importedAt), shareName };
  }
  var unimplemented = (error) => error?.code === "UNIMPLEMENTED" || /not implemented/i.test(error?.message || "");
  var GPX_WEB_SHARE_UNSUPPORTED = "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C\uB294 GPX \uD30C\uC77C \uACF5\uC720\uB97C \uC9C0\uC6D0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uB2E4\uC6B4\uB85C\uB4DC \uD6C4 \uACF5\uC720\uD574 \uC8FC\uC138\uC694.";
  async function openGpxExport() {
    if (state.view !== "detail" || state.gpx) return;
    const file = await gpxForDetail();
    const native = Boolean(nativePlugin("GpxFileSaver") || nativePlugin("Share") && nativePlugin("Filesystem"));
    let webFile = null, shareMode = "none";
    if (native) shareMode = "native";
    else if (file && typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof File === "function") {
      try {
        const candidate = new File([file.content], file.fileName, { type: GPX_TYPE });
        if (navigator.canShare?.({ files: [candidate] })) {
          webFile = candidate;
          shareMode = "web";
        }
      } catch {
        shareMode = "none";
      }
    }
    state.gpx = {
      fileName: file?.fileName || rideGpxFileName("POWDERLINE"),
      shareMode,
      webFile,
      busy: false,
      error: file ? null : "\uB0B4\uBCF4\uB0BC GPS \uC88C\uD45C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.",
      ready: Boolean(file)
    };
    await render({ focus: false });
    screen.querySelector('[data-action="gpx-save"]')?.focus({ preventScroll: true });
  }
  function closeGpxExport() {
    if (!state.gpx || state.gpx.busy) return false;
    state.gpx = null;
    void render({ focus: false }).then(() => screen.querySelector('[data-action="export-gpx"]')?.focus({ preventScroll: true }));
    return true;
  }
  async function shareGpxOnWeb(g) {
    if (g.shareMode !== "web" || !g.webFile) return;
    let sharing;
    try {
      sharing = navigator.share({ files: [g.webFile] });
    } catch (error) {
      sharing = Promise.reject(error);
    }
    g.busy = true;
    g.error = null;
    void render({ focus: false });
    try {
      await sharing;
      state.gpx = null;
    } catch (error) {
      if (state.gpx !== g) return;
      g.busy = false;
      if (error?.name === "AbortError") {
      } else if (error?.name === "NotAllowedError") g.error = "\uACF5\uC720\uB97C \uC2DC\uC791\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.";
      else if (error?.name === "TypeError" || error?.name === "NotSupportedError" || error?.name === "DataError") {
        g.shareMode = "none";
      } else g.error = "\uACF5\uC720\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.";
      console.warn("MY RIDE GPX web share:", error?.name || "unknown");
    }
    await render({ focus: false });
  }
  async function runGpxExport(kind) {
    const g = state.gpx;
    if (!g || g.busy || !g.ready) return;
    if (kind === "share" && g.shareMode !== "native") return void shareGpxOnWeb(g);
    g.busy = true;
    g.error = null;
    await render({ focus: false });
    try {
      const file = await gpxForDetail();
      if (!file) throw Object.assign(new Error("no track"), { code: "NO_TRACK" });
      if (kind === "save") {
        const saver = nativePlugin("GpxFileSaver");
        if (saver?.saveGpx) {
          let result = null;
          try {
            result = await saver.saveGpxToDownloads({ content: file.content, fileName: file.fileName });
          } catch (error) {
            if (!unimplemented(error)) throw error;
            result = { unsupported: true };
          }
          if (result?.unsupported) {
            result = await saver.saveGpx({ content: file.content, fileName: file.fileName });
            if (result?.saved !== true) {
              g.busy = false;
              return void render({ focus: false });
            }
            result = { saved: true, fileName: file.fileName, location: "\uC120\uD0DD\uD55C \uC800\uC7A5 \uC704\uCE58", bytes: result.bytesWritten };
          }
          if (result?.saved !== true) throw new Error("not saved");
          Object.assign(g, { busy: false, done: {
            fileName: result.fileName || file.fileName,
            location: result.location === "Download/POWDERLINE" ? "\uB2E4\uC6B4\uB85C\uB4DC/POWDERLINE" : result.location || "\uB2E4\uC6B4\uB85C\uB4DC/POWDERLINE",
            bytes: result.bytes
          } });
          return void render({ focus: false });
        } else {
          const url = URL.createObjectURL(new Blob([file.content], { type: `${GPX_TYPE};charset=utf-8` }));
          const link = Object.assign(document.createElement("a"), { href: url, download: file.fileName });
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1e3);
        }
      } else {
        const saver = nativePlugin("GpxFileSaver"), share = nativePlugin("Share"), fs = nativePlugin("Filesystem");
        let sharedNatively = false;
        if (saver) {
          try {
            await saver.shareGpx({ content: file.content, shareName: file.shareName, dialogTitle: L("GPX \uACBD\uB85C \uB0B4\uBCF4\uB0B4\uAE30") });
            sharedNatively = true;
          } catch (error) {
            if (!unimplemented(error)) throw error;
          }
        }
        if (sharedNatively) {
        } else if (share && fs) {
          const written = await fs.writeFile({ path: file.shareName, data: file.content, directory: "CACHE", encoding: "utf8" });
          await share.share({ dialogTitle: L("GPX \uACBD\uB85C \uB0B4\uBCF4\uB0B4\uAE30"), files: [written.uri] });
        } else {
          await navigator.share({ files: [new File([file.content], file.fileName, { type: GPX_TYPE })], title: file.fileName });
        }
      }
      state.gpx = null;
      await render({ focus: false });
    } catch (error) {
      if (!state.gpx) return;
      state.gpx.busy = false;
      const cancelled = error?.name === "AbortError" || /cancel/i.test(error?.message || "");
      if (!cancelled) {
        console.warn("MY RIDE GPX export failed:", error?.code || error?.name || "unknown");
        state.gpx.error = error?.code === "NO_TRACK" ? "\uB0B4\uBCF4\uB0BC GPS \uC88C\uD45C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4." : kind === "save" ? "GPX \uD30C\uC77C\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4." : "\uACF5\uC720\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.";
      }
      await render({ focus: false });
    }
  }
  async function openDeleteConfirm() {
    if (state.view !== "detail" || state.deleteConfirm) return;
    const activity = await ownedActivity(state.detailId);
    if (!activity || !canEditRideActivity(activity, currentUserId()) || state.view !== "detail" || state.detailId !== activity.id) return;
    state.deleteConfirm = true;
    state.deleteError = null;
    await render({ focus: false });
    screen.querySelector('[data-action="delete-cancel"]')?.focus({ preventScroll: true });
  }
  function closeDeleteConfirm() {
    if (!state.deleteConfirm || state.deleting) return false;
    state.deleteConfirm = false;
    state.deleteError = null;
    void render({ focus: false }).then(() => screen.querySelector('[data-action="delete"]')?.focus({ preventScroll: true }));
    return true;
  }
  async function confirmDelete() {
    if (!state.deleteConfirm || state.deleting || state.view !== "detail") return;
    const id = state.detailId;
    state.deleting = true;
    state.deleteError = null;
    await render({ focus: false });
    try {
      const activity = await ownedActivity(id);
      if (!activity || !canEditRideActivity(activity, currentUserId())) throw new Error("\uC0AD\uC81C\uD560 \uC218 \uC5C6\uB294 \uAE30\uB85D\uC785\uB2C8\uB2E4.");
      const queued = analysisQueue.indexOf(id);
      if (queued >= 0) {
        analysisQueue.splice(queued, 1);
        analysisQueued.delete(id);
      }
      cancelAnalysisJob(id);
      await deleteRideActivity(id);
      state.activities = null;
      state.edits.delete(id);
      for (const key of derivedCache.keys()) if (key.startsWith(`${id}:`)) derivedCache.delete(key);
      revokePhotoUrls();
      destroy();
      state.mapActivity = null;
      state.chart = null;
      state.deleteConfirm = false;
      state.deleting = false;
      state.detailId = null;
      go("list");
    } catch (error) {
      console.warn("MY RIDE delete failed:", error?.name || "unknown");
      state.deleting = false;
      state.deleteError = "\uAE30\uB85D\uC744 \uC0AD\uC81C\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.";
      await render({ focus: false });
      screen.querySelector('[data-action="delete-cancel"]')?.focus({ preventScroll: true });
    }
  }
  function handleBack() {
    if (!screen || screen.hidden) return false;
    if (state.importing) return true;
    if (state.deleteConfirm) {
      closeDeleteConfirm();
      return true;
    }
    if (state.gpx) {
      closeGpxExport();
      return true;
    }
    if (closeRun()) return true;
    if (closeGps()) return true;
    if (state.view === "edit") return leaveEdit();
    if (state.view === "share") return leaveShare();
    if (state.view === "list") close();
    else go("list", { pending: null });
    return true;
  }
  async function choose(file) {
    if (!file) return;
    const fileName = file.name;
    const step = async (busy) => {
      state.pending = { fileName, busy };
      await render({ focus: false });
    };
    await step("\uD30C\uC77C \uD655\uC778 \uC911\u2026");
    try {
      const format = (fileName.split(".").pop() || "").toUpperCase();
      if (!["FIT", "TCX", "GPX"].includes(format)) throw new RideImportError("UNSUPPORTED_FORMAT", "unsupported");
      if (!file.size || file.size > MAX_FILE_BYTES2) throw new RideImportError("INVALID_SIZE", "size");
      const ownerId = currentUserId();
      if (!ownerId) throw new RideImportError("SIGN_IN_REQUIRED", "sign in");
      const fingerprint = await fingerprintFile(format, file);
      const existing = await getRideActivityByFingerprint(fingerprint, ownerId);
      if (existing) {
        state.pending = { fileName, duplicate: existing };
        return;
      }
      const activity = await convertRideFile(file, { fingerprint });
      let analysed = activity;
      if (activity.analysisState === "READY") {
        await step("\uAD6C\uAC04 \uBD84\uC11D \uC911\u2026");
        try {
          analysed = { ...activity, ...await runAnalysisInWorker({ activity }) };
        } catch (error) {
          console.warn("MY RIDE import analysis deferred:", error);
          analysed = activity;
        }
      }
      if (currentUserId() !== ownerId) throw new RideImportError("SIGN_IN_REQUIRED", "account changed");
      state.pending = { fileName, fileBytes: file.size, activity: { ...analysed, ownerId }, title: activity.name, ownerId };
    } catch (error) {
      state.pending = { fileName, error: messageFor(error) };
      console.warn("MY RIDE import failed:", error?.code || error?.name || "unknown");
    } finally {
      if (state.view === "import") await render({ focus: false });
    }
  }
  async function saveImport() {
    const p = state.pending;
    if (!p?.activity || state.importing) return;
    state.importing = true;
    await render({ focus: false });
    try {
      const name = (p.title || "").trim() || p.activity.name;
      if (!p.ownerId || p.ownerId !== currentUserId()) throw new Error("The signed-in account changed");
      const result = await saveRideActivity({ ...p.activity, ownerId: p.ownerId, name });
      state.activities = null;
      state.importing = false;
      go("detail", { detailId: result.activity.id, pending: null });
    } catch (error) {
      state.importing = false;
      state.pending = { fileName: p.fileName, error: messageFor(error) };
      console.warn("MY RIDE save failed:", error?.name || "unknown");
      await render({ focus: false });
    }
  }
  function messageFor(error) {
    if (error?.code === "UNSUPPORTED_FORMAT") return "FIT, TCX \uB610\uB294 GPX \uD30C\uC77C\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.";
    if (error?.code === "INVALID_SIZE") return "\uBE44\uC5B4 \uC788\uAC70\uB098 100 MB\uB97C \uB118\uB294 \uD30C\uC77C\uC740 \uAC00\uC838\uC62C \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.";
    if (error?.code === "NO_TRACK") return "GPS \uD2B8\uB799 \uC88C\uD45C\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.";
    if (error?.code === "SIGN_IN_REQUIRED") return "\uB85C\uADF8\uC778\uD55C \uACC4\uC815\uC73C\uB85C\uB9CC \uAC00\uC838\uC62C \uC218 \uC788\uC2B5\uB2C8\uB2E4.";
    if (typeof error?.code === "string" && error.code.startsWith("INVALID_")) return "\uD30C\uC77C \uD615\uC2DD \uB610\uB294 \uB370\uC774\uD130\uAC00 \uC190\uC0C1\uB418\uC5C8\uC2B5\uB2C8\uB2E4.";
    if (error?.name === "QuotaExceededError") return "\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC774 \uBD80\uC871\uD569\uB2C8\uB2E4.";
    return "\uAC00\uC838\uC624\uAE30\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4. \uC800\uC7A5 \uACF5\uAC04\uACFC \uD30C\uC77C\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.";
  }
  var searchTimer = 0;
  function bind() {
    screen.addEventListener("error", (event) => {
      if (event.target.matches?.(".mr-garmin-logo")) event.target.closest(".mr-garmin-panel")?.classList.add("no-logo");
    }, true);
    screen.addEventListener("click", (event) => {
      if (event.target.matches?.(".mr-modal[data-backdrop]")) {
        if (event.target.dataset.modal === "delete") closeDeleteConfirm();
        else if (event.target.dataset.modal === "gpx") closeGpxExport();
        else if (!closeRun()) closeGps();
        return;
      }
      const el = event.target.closest("[data-action]");
      if (!el || el.disabled) return;
      const { action, id } = el.dataset;
      if (action === "close") close();
      else if (action === "back") handleBack();
      else if (action === "open-import") go("import", { pending: null });
      else if (action === "export-gpx") void openGpxExport();
      else if (action === "gpx-cancel") closeGpxExport();
      else if (action === "gpx-save") void runGpxExport("save");
      else if (action === "gpx-share") void runGpxExport("share");
      else if (action === "garmin-connect") void connectGarmin();
      else if (action === "garmin-disconnect") {
        if (window.confirm(L("Garmin Connect \uC5F0\uACB0\uC744 \uD574\uC81C\uD560\uAE4C\uC694? \uC0C8 Garmin \uD65C\uB3D9\uC740 \uB354 \uC774\uC0C1 MY RIDE\uB85C \uAC00\uC838\uC624\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC774\uBBF8 \uAC00\uC838\uC628 \uAE30\uB85D\uC740 \uADF8\uB300\uB85C \uB0A8\uC2B5\uB2C8\uB2E4."))) void disconnectGarmin();
      } else if (action === "garmin-sync") {
        if (!garminState().syncing) void syncGarminNow().then(() => {
          invalidate();
          void refreshEntry();
        });
      } else if (action === "open-detail") go("detail", { detailId: id, pending: null });
      else if (action === "open-run") openRun(Number(el.dataset.run));
      else if (action === "open-gps") openGps();
      else if (action === "retry-analysis" && state.detailId) retryAnalysis(state.detailId);
      else if (action === "map-fit") fit2({ animate: true });
      else if (action === "fold") toggleFold(el);
      else if (action === "all") {
        state.filters = ALL_FILTERS();
        void render({ focus: false });
      } else if (action === "sort") {
        state.filters.order = state.filters.order === "desc" ? "asc" : "desc";
        void render({ focus: false });
      } else if (action === "save-import") void saveImport();
      else if (action === "edit") openEdit(el.dataset.focusField);
      else if (action === "share") void openShare();
      else if (action === "delete") void openDeleteConfirm();
      else if (action === "delete-cancel") closeDeleteConfirm();
      else if (action === "delete-confirm") void confirmDelete();
      else if (action === "card-save") void saveCard();
      else if (action === "card-share") void sendCard();
      else if (action === "save-edit") void saveEdit();
      else if (action === "photo-remove" && state.edit) {
        if (state.edit.photoUrl) URL.revokeObjectURL(state.edit.photoUrl);
        Object.assign(state.edit, { photo: null, photoUrl: null, dirty: true, error: null });
        void render({ focus: false });
      }
    });
    screen.addEventListener("input", (event) => {
      const input = event.target;
      if (input.dataset.input === "query") {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          state.filters.query = input.value;
          void render({ focus: false });
        }, 200);
      } else if (input.dataset.input === "title" && state.pending) {
        state.pending.title = input.value;
        state.pending.titleEdited = true;
      } else if (state.edit && (input.dataset.input === "edit-title" || input.dataset.input === "edit-memo")) {
        state.edit[input.dataset.input === "edit-title" ? "title" : "memo"] = input.value;
        state.edit.dirty = true;
        const count = screen.querySelector("[data-memo-count]");
        if (count && input.dataset.input === "edit-memo") count.textContent = `${input.value.length}/${RIDE_EDIT_LIMITS.memo}`;
      }
    });
    screen.addEventListener("change", (event) => {
      const input = event.target;
      if (input.dataset.input === "year") {
        state.filters.year = input.value;
        void render({ focus: false });
        return;
      }
      if (input.dataset.input === "type") {
        state.filters.type = input.value;
        void render({ focus: false });
        return;
      }
      if (input.dataset.input === "edit-photo") {
        const photo = input.files?.[0];
        input.value = "";
        void choosePhoto(photo);
        return;
      }
      if (input.dataset.input !== "file") return;
      const file = input.files?.[0];
      input.value = "";
      void choose(file);
    });
    let dragging = null;
    screen.addEventListener("pointerdown", (event) => {
      const box = event.target.closest(".mr-chart-box");
      if (!box) return;
      dragging = box;
      try {
        box.setPointerCapture(event.pointerId);
      } catch {
      }
      moveCursor(box, event.clientX);
    });
    screen.addEventListener("pointermove", (event) => {
      const box = dragging || (event.pointerType === "mouse" ? event.target.closest(".mr-chart-box") : null);
      if (box) moveCursor(box, event.clientX);
    });
    const endDrag = () => {
      dragging = null;
    };
    screen.addEventListener("pointerup", endDrag);
    screen.addEventListener("pointercancel", endDrag);
    screen.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        handleBack();
      }
    });
    document.addEventListener("click", (event) => {
      const entry = event.target.closest("[data-mr-open]");
      if (entry) {
        event.preventDefault();
        if ($("pcAccountModal") && !$("pcAccountModal").hidden) $("pcAccountCloseBtn")?.click();
        open(entry);
        return;
      }
      if (event.target.closest(".mobile-hud-bottom-nav .mobile-nav-item")) close();
    });
  }
  function initialize() {
    screen = $("myRideScreen");
    if (!screen) return;
    bind();
    void refreshEntry();
    setTimeout(resumePendingAnalyses, 5e3);
    onGarminChange(() => {
      if (screen && !screen.hidden && state.view === "list") void render({ focus: false });
    });
    setGarminImporter({
      file: importGarminFile,
      summary: importGarminSummary,
      unowned: listUnownedGarminActivities,
      claim: async (ids, owner) => {
        if (owner !== currentUserId() || closedOwners2.has(owner)) return { claimed: 0 };
        const result = await claimRideActivities(ids, owner);
        if (result.claimed) {
          invalidate();
          void refreshEntry();
          if (screen && !screen.hidden && state.view === "list") void render({ focus: false });
        }
        return result;
      }
    });
    try {
      localStorage.removeItem(ANALYSIS_RUNS_KEY);
    } catch {
    }
    window.addEventListener("powderline:accountchange", () => {
      syncAccount();
    });
    void consumeGarminReturn().then((handled) => {
      if (handled && screen.hidden) {
        garminJustSettled = true;
        open(null);
      }
    });
    window.addEventListener("powderline:languagechange", () => {
      if (screen && !screen.hidden) void render({ focus: false });
      else void refreshEntry();
    });
    new MutationObserver(() => {
      if (document.body.dataset.mobileView !== state.openedView) close();
    }).observe(document.body, { attributes: true, attributeFilter: ["data-mobile-view"] });
  }
  if (typeof window !== "undefined") {
    window.PowderlineRideActivity = Object.freeze({
      saveRideOnRecording: saveAndAnalyzeRideOn,
      // Account deletion (app.js, after the server confirmed it): stops this account's Garmin import and analyses, then
      // deletes its records with their title / memo / photo and its retry state. Ownerless older records and other
      // accounts' records stay. Resolves {ok, remaining} after re-counting what is left.
      deleteOwnerData: async (uid) => {
        if (!uid) return { ok: false, remaining: null };
        closedOwners2.add(uid);
        closeRideActivityOwner(uid);
        closeGarminAccount(uid);
        for (const id of [...analysisQueued]) if (analysisOwner.get(id) === uid) {
          try {
            cancelAnalysisJob(id);
          } catch {
          }
        }
        for (let i = analysisQueue.length - 1; i >= 0; i--) if (analysisOwner.get(analysisQueue[i]) === uid) analysisQueue.splice(i, 1);
        try {
          localStorage.removeItem(`${ANALYSIS_RUNS_KEY}.${uid}`);
        } catch {
        }
        await deleteOwnerRideActivities(uid);
        const remaining = await countOwnerRideActivities(uid);
        state.activities = null;
        state.edits = /* @__PURE__ */ new Map();
        state.editsUser = null;
        revokePhotoUrls();
        if (screen && !screen.hidden) close();
        void refreshEntry();
        return { ok: remaining === 0, remaining };
      }
    });
    window.PowderlineMyRide = Object.freeze({
      open,
      close,
      handleBack,
      isOpen: () => Boolean(screen && !screen.hidden),
      openDetail: (id) => {
        if (!screen || !id) return false;
        if (!screen.hidden) go("detail", { detailId: id, pending: null });
        else open(null, id);
        return true;
      },
      mapStats: stats,
      // diagnostics: the one shared map (instances / creations / shown lines)
      shareCardTiming: () => lastShareTiming ? { ...lastShareTiming } : null
    });
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
    else initialize();
  }
})();
/*! Bundled license information:

ieee754/index.js:
  (*! ieee754. BSD-3-Clause License. Feross Aboukhadijeh <https://feross.org/opensource> *)

buffer/index.js:
  (*!
   * The buffer module from node.js, for the browser.
   *
   * @author   Feross Aboukhadijeh <https://feross.org>
   * @license  MIT
   *)
*/
