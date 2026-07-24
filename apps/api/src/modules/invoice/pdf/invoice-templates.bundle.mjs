// ../../node_modules/clsx/dist/clsx.mjs
function r(e) {
  var t,
    f,
    n = '';
  if ('string' == typeof e || 'number' == typeof e) n += e;
  else if ('object' == typeof e)
    if (Array.isArray(e)) {
      var o = e.length;
      for (t = 0; t < o; t++) e[t] && (f = r(e[t])) && (n && (n += ' '), (n += f));
    } else for (f in e) e[f] && (n && (n += ' '), (n += f));
  return n;
}
function clsx() {
  for (var e, t, f = 0, n = '', o = arguments.length; f < o; f++)
    (e = arguments[f]) && (t = r(e)) && (n && (n += ' '), (n += t));
  return n;
}

// ../../node_modules/tailwind-merge/dist/bundle-mjs.mjs
var CLASS_PART_SEPARATOR = '-';
var createClassGroupUtils = (config) => {
  const classMap = createClassMap(config);
  const { conflictingClassGroups, conflictingClassGroupModifiers } = config;
  const getClassGroupId = (className) => {
    const classParts = className.split(CLASS_PART_SEPARATOR);
    if (classParts[0] === '' && classParts.length !== 1) {
      classParts.shift();
    }
    return getGroupRecursive(classParts, classMap) || getGroupIdForArbitraryProperty(className);
  };
  const getConflictingClassGroupIds = (classGroupId, hasPostfixModifier) => {
    const conflicts = conflictingClassGroups[classGroupId] || [];
    if (hasPostfixModifier && conflictingClassGroupModifiers[classGroupId]) {
      return [...conflicts, ...conflictingClassGroupModifiers[classGroupId]];
    }
    return conflicts;
  };
  return {
    getClassGroupId,
    getConflictingClassGroupIds,
  };
};
var getGroupRecursive = (classParts, classPartObject) => {
  if (classParts.length === 0) {
    return classPartObject.classGroupId;
  }
  const currentClassPart = classParts[0];
  const nextClassPartObject = classPartObject.nextPart.get(currentClassPart);
  const classGroupFromNextClassPart = nextClassPartObject
    ? getGroupRecursive(classParts.slice(1), nextClassPartObject)
    : void 0;
  if (classGroupFromNextClassPart) {
    return classGroupFromNextClassPart;
  }
  if (classPartObject.validators.length === 0) {
    return void 0;
  }
  const classRest = classParts.join(CLASS_PART_SEPARATOR);
  return classPartObject.validators.find(({ validator }) => validator(classRest))?.classGroupId;
};
var arbitraryPropertyRegex = /^\[(.+)\]$/;
var getGroupIdForArbitraryProperty = (className) => {
  if (arbitraryPropertyRegex.test(className)) {
    const arbitraryPropertyClassName = arbitraryPropertyRegex.exec(className)[1];
    const property = arbitraryPropertyClassName?.substring(0, arbitraryPropertyClassName.indexOf(':'));
    if (property) {
      return 'arbitrary..' + property;
    }
  }
};
var createClassMap = (config) => {
  const { theme, prefix } = config;
  const classMap = {
    nextPart: /* @__PURE__ */ new Map(),
    validators: [],
  };
  const prefixedClassGroupEntries = getPrefixedClassGroupEntries(Object.entries(config.classGroups), prefix);
  prefixedClassGroupEntries.forEach(([classGroupId, classGroup]) => {
    processClassesRecursively(classGroup, classMap, classGroupId, theme);
  });
  return classMap;
};
var processClassesRecursively = (classGroup, classPartObject, classGroupId, theme) => {
  classGroup.forEach((classDefinition) => {
    if (typeof classDefinition === 'string') {
      const classPartObjectToEdit =
        classDefinition === '' ? classPartObject : getPart(classPartObject, classDefinition);
      classPartObjectToEdit.classGroupId = classGroupId;
      return;
    }
    if (typeof classDefinition === 'function') {
      if (isThemeGetter(classDefinition)) {
        processClassesRecursively(classDefinition(theme), classPartObject, classGroupId, theme);
        return;
      }
      classPartObject.validators.push({
        validator: classDefinition,
        classGroupId,
      });
      return;
    }
    Object.entries(classDefinition).forEach(([key, classGroup2]) => {
      processClassesRecursively(classGroup2, getPart(classPartObject, key), classGroupId, theme);
    });
  });
};
var getPart = (classPartObject, path) => {
  let currentClassPartObject = classPartObject;
  path.split(CLASS_PART_SEPARATOR).forEach((pathPart) => {
    if (!currentClassPartObject.nextPart.has(pathPart)) {
      currentClassPartObject.nextPart.set(pathPart, {
        nextPart: /* @__PURE__ */ new Map(),
        validators: [],
      });
    }
    currentClassPartObject = currentClassPartObject.nextPart.get(pathPart);
  });
  return currentClassPartObject;
};
var isThemeGetter = (func) => func.isThemeGetter;
var getPrefixedClassGroupEntries = (classGroupEntries, prefix) => {
  if (!prefix) {
    return classGroupEntries;
  }
  return classGroupEntries.map(([classGroupId, classGroup]) => {
    const prefixedClassGroup = classGroup.map((classDefinition) => {
      if (typeof classDefinition === 'string') {
        return prefix + classDefinition;
      }
      if (typeof classDefinition === 'object') {
        return Object.fromEntries(
          Object.entries(classDefinition).map(([key, value]) => [prefix + key, value]),
        );
      }
      return classDefinition;
    });
    return [classGroupId, prefixedClassGroup];
  });
};
var createLruCache = (maxCacheSize) => {
  if (maxCacheSize < 1) {
    return {
      get: () => void 0,
      set: () => {},
    };
  }
  let cacheSize = 0;
  let cache = /* @__PURE__ */ new Map();
  let previousCache = /* @__PURE__ */ new Map();
  const update = (key, value) => {
    cache.set(key, value);
    cacheSize++;
    if (cacheSize > maxCacheSize) {
      cacheSize = 0;
      previousCache = cache;
      cache = /* @__PURE__ */ new Map();
    }
  };
  return {
    get(key) {
      let value = cache.get(key);
      if (value !== void 0) {
        return value;
      }
      if ((value = previousCache.get(key)) !== void 0) {
        update(key, value);
        return value;
      }
    },
    set(key, value) {
      if (cache.has(key)) {
        cache.set(key, value);
      } else {
        update(key, value);
      }
    },
  };
};
var IMPORTANT_MODIFIER = '!';
var createParseClassName = (config) => {
  const { separator, experimentalParseClassName } = config;
  const isSeparatorSingleCharacter = separator.length === 1;
  const firstSeparatorCharacter = separator[0];
  const separatorLength = separator.length;
  const parseClassName = (className) => {
    const modifiers = [];
    let bracketDepth = 0;
    let modifierStart = 0;
    let postfixModifierPosition;
    for (let index = 0; index < className.length; index++) {
      let currentCharacter = className[index];
      if (bracketDepth === 0) {
        if (
          currentCharacter === firstSeparatorCharacter &&
          (isSeparatorSingleCharacter || className.slice(index, index + separatorLength) === separator)
        ) {
          modifiers.push(className.slice(modifierStart, index));
          modifierStart = index + separatorLength;
          continue;
        }
        if (currentCharacter === '/') {
          postfixModifierPosition = index;
          continue;
        }
      }
      if (currentCharacter === '[') {
        bracketDepth++;
      } else if (currentCharacter === ']') {
        bracketDepth--;
      }
    }
    const baseClassNameWithImportantModifier =
      modifiers.length === 0 ? className : className.substring(modifierStart);
    const hasImportantModifier = baseClassNameWithImportantModifier.startsWith(IMPORTANT_MODIFIER);
    const baseClassName = hasImportantModifier
      ? baseClassNameWithImportantModifier.substring(1)
      : baseClassNameWithImportantModifier;
    const maybePostfixModifierPosition =
      postfixModifierPosition && postfixModifierPosition > modifierStart
        ? postfixModifierPosition - modifierStart
        : void 0;
    return {
      modifiers,
      hasImportantModifier,
      baseClassName,
      maybePostfixModifierPosition,
    };
  };
  if (experimentalParseClassName) {
    return (className) =>
      experimentalParseClassName({
        className,
        parseClassName,
      });
  }
  return parseClassName;
};
var sortModifiers = (modifiers) => {
  if (modifiers.length <= 1) {
    return modifiers;
  }
  const sortedModifiers = [];
  let unsortedModifiers = [];
  modifiers.forEach((modifier) => {
    const isArbitraryVariant = modifier[0] === '[';
    if (isArbitraryVariant) {
      sortedModifiers.push(...unsortedModifiers.sort(), modifier);
      unsortedModifiers = [];
    } else {
      unsortedModifiers.push(modifier);
    }
  });
  sortedModifiers.push(...unsortedModifiers.sort());
  return sortedModifiers;
};
var createConfigUtils = (config) => ({
  cache: createLruCache(config.cacheSize),
  parseClassName: createParseClassName(config),
  ...createClassGroupUtils(config),
});
var SPLIT_CLASSES_REGEX = /\s+/;
var mergeClassList = (classList, configUtils) => {
  const { parseClassName, getClassGroupId, getConflictingClassGroupIds } = configUtils;
  const classGroupsInConflict = [];
  const classNames = classList.trim().split(SPLIT_CLASSES_REGEX);
  let result = '';
  for (let index = classNames.length - 1; index >= 0; index -= 1) {
    const originalClassName = classNames[index];
    const { modifiers, hasImportantModifier, baseClassName, maybePostfixModifierPosition } =
      parseClassName(originalClassName);
    let hasPostfixModifier = Boolean(maybePostfixModifierPosition);
    let classGroupId = getClassGroupId(
      hasPostfixModifier ? baseClassName.substring(0, maybePostfixModifierPosition) : baseClassName,
    );
    if (!classGroupId) {
      if (!hasPostfixModifier) {
        result = originalClassName + (result.length > 0 ? ' ' + result : result);
        continue;
      }
      classGroupId = getClassGroupId(baseClassName);
      if (!classGroupId) {
        result = originalClassName + (result.length > 0 ? ' ' + result : result);
        continue;
      }
      hasPostfixModifier = false;
    }
    const variantModifier = sortModifiers(modifiers).join(':');
    const modifierId = hasImportantModifier ? variantModifier + IMPORTANT_MODIFIER : variantModifier;
    const classId = modifierId + classGroupId;
    if (classGroupsInConflict.includes(classId)) {
      continue;
    }
    classGroupsInConflict.push(classId);
    const conflictGroups = getConflictingClassGroupIds(classGroupId, hasPostfixModifier);
    for (let i = 0; i < conflictGroups.length; ++i) {
      const group = conflictGroups[i];
      classGroupsInConflict.push(modifierId + group);
    }
    result = originalClassName + (result.length > 0 ? ' ' + result : result);
  }
  return result;
};
function twJoin() {
  let index = 0;
  let argument;
  let resolvedValue;
  let string = '';
  while (index < arguments.length) {
    if ((argument = arguments[index++])) {
      if ((resolvedValue = toValue(argument))) {
        string && (string += ' ');
        string += resolvedValue;
      }
    }
  }
  return string;
}
var toValue = (mix) => {
  if (typeof mix === 'string') {
    return mix;
  }
  let resolvedValue;
  let string = '';
  for (let k = 0; k < mix.length; k++) {
    if (mix[k]) {
      if ((resolvedValue = toValue(mix[k]))) {
        string && (string += ' ');
        string += resolvedValue;
      }
    }
  }
  return string;
};
function createTailwindMerge(createConfigFirst, ...createConfigRest) {
  let configUtils;
  let cacheGet;
  let cacheSet;
  let functionToCall = initTailwindMerge;
  function initTailwindMerge(classList) {
    const config = createConfigRest.reduce(
      (previousConfig, createConfigCurrent) => createConfigCurrent(previousConfig),
      createConfigFirst(),
    );
    configUtils = createConfigUtils(config);
    cacheGet = configUtils.cache.get;
    cacheSet = configUtils.cache.set;
    functionToCall = tailwindMerge;
    return tailwindMerge(classList);
  }
  function tailwindMerge(classList) {
    const cachedResult = cacheGet(classList);
    if (cachedResult) {
      return cachedResult;
    }
    const result = mergeClassList(classList, configUtils);
    cacheSet(classList, result);
    return result;
  }
  return function callTailwindMerge() {
    return functionToCall(twJoin.apply(null, arguments));
  };
}
var fromTheme = (key) => {
  const themeGetter = (theme) => theme[key] || [];
  themeGetter.isThemeGetter = true;
  return themeGetter;
};
var arbitraryValueRegex = /^\[(?:([a-z-]+):)?(.+)\]$/i;
var fractionRegex = /^\d+\/\d+$/;
var stringLengths = /* @__PURE__ */ new Set(['px', 'full', 'screen']);
var tshirtUnitRegex = /^(\d+(\.\d+)?)?(xs|sm|md|lg|xl)$/;
var lengthUnitRegex =
  /\d+(%|px|r?em|[sdl]?v([hwib]|min|max)|pt|pc|in|cm|mm|cap|ch|ex|r?lh|cq(w|h|i|b|min|max))|\b(calc|min|max|clamp)\(.+\)|^0$/;
var colorFunctionRegex = /^(rgba?|hsla?|hwb|(ok)?(lab|lch)|color-mix)\(.+\)$/;
var shadowRegex = /^(inset_)?-?((\d+)?\.?(\d+)[a-z]+|0)_-?((\d+)?\.?(\d+)[a-z]+|0)/;
var imageRegex =
  /^(url|image|image-set|cross-fade|element|(repeating-)?(linear|radial|conic)-gradient)\(.+\)$/;
var isLength = (value) => isNumber(value) || stringLengths.has(value) || fractionRegex.test(value);
var isArbitraryLength = (value) => getIsArbitraryValue(value, 'length', isLengthOnly);
var isNumber = (value) => Boolean(value) && !Number.isNaN(Number(value));
var isArbitraryNumber = (value) => getIsArbitraryValue(value, 'number', isNumber);
var isInteger = (value) => Boolean(value) && Number.isInteger(Number(value));
var isPercent = (value) => value.endsWith('%') && isNumber(value.slice(0, -1));
var isArbitraryValue = (value) => arbitraryValueRegex.test(value);
var isTshirtSize = (value) => tshirtUnitRegex.test(value);
var sizeLabels = /* @__PURE__ */ new Set(['length', 'size', 'percentage']);
var isArbitrarySize = (value) => getIsArbitraryValue(value, sizeLabels, isNever);
var isArbitraryPosition = (value) => getIsArbitraryValue(value, 'position', isNever);
var imageLabels = /* @__PURE__ */ new Set(['image', 'url']);
var isArbitraryImage = (value) => getIsArbitraryValue(value, imageLabels, isImage);
var isArbitraryShadow = (value) => getIsArbitraryValue(value, '', isShadow);
var isAny = () => true;
var getIsArbitraryValue = (value, label, testValue) => {
  const result = arbitraryValueRegex.exec(value);
  if (result) {
    if (result[1]) {
      return typeof label === 'string' ? result[1] === label : label.has(result[1]);
    }
    return testValue(result[2]);
  }
  return false;
};
var isLengthOnly = (value) =>
  // `colorFunctionRegex` check is necessary because color functions can have percentages in them which which would be incorrectly classified as lengths.
  // For example, `hsl(0 0% 0%)` would be classified as a length without this check.
  // I could also use lookbehind assertion in `lengthUnitRegex` but that isn't supported widely enough.
  lengthUnitRegex.test(value) && !colorFunctionRegex.test(value);
var isNever = () => false;
var isShadow = (value) => shadowRegex.test(value);
var isImage = (value) => imageRegex.test(value);
var getDefaultConfig = () => {
  const colors = fromTheme('colors');
  const spacing = fromTheme('spacing');
  const blur = fromTheme('blur');
  const brightness = fromTheme('brightness');
  const borderColor = fromTheme('borderColor');
  const borderRadius = fromTheme('borderRadius');
  const borderSpacing = fromTheme('borderSpacing');
  const borderWidth = fromTheme('borderWidth');
  const contrast = fromTheme('contrast');
  const grayscale = fromTheme('grayscale');
  const hueRotate = fromTheme('hueRotate');
  const invert = fromTheme('invert');
  const gap = fromTheme('gap');
  const gradientColorStops = fromTheme('gradientColorStops');
  const gradientColorStopPositions = fromTheme('gradientColorStopPositions');
  const inset = fromTheme('inset');
  const margin = fromTheme('margin');
  const opacity = fromTheme('opacity');
  const padding = fromTheme('padding');
  const saturate = fromTheme('saturate');
  const scale = fromTheme('scale');
  const sepia = fromTheme('sepia');
  const skew = fromTheme('skew');
  const space = fromTheme('space');
  const translate = fromTheme('translate');
  const getOverscroll = () => ['auto', 'contain', 'none'];
  const getOverflow = () => ['auto', 'hidden', 'clip', 'visible', 'scroll'];
  const getSpacingWithAutoAndArbitrary = () => ['auto', isArbitraryValue, spacing];
  const getSpacingWithArbitrary = () => [isArbitraryValue, spacing];
  const getLengthWithEmptyAndArbitrary = () => ['', isLength, isArbitraryLength];
  const getNumberWithAutoAndArbitrary = () => ['auto', isNumber, isArbitraryValue];
  const getPositions = () => [
    'bottom',
    'center',
    'left',
    'left-bottom',
    'left-top',
    'right',
    'right-bottom',
    'right-top',
    'top',
  ];
  const getLineStyles = () => ['solid', 'dashed', 'dotted', 'double', 'none'];
  const getBlendModes = () => [
    'normal',
    'multiply',
    'screen',
    'overlay',
    'darken',
    'lighten',
    'color-dodge',
    'color-burn',
    'hard-light',
    'soft-light',
    'difference',
    'exclusion',
    'hue',
    'saturation',
    'color',
    'luminosity',
  ];
  const getAlign = () => ['start', 'end', 'center', 'between', 'around', 'evenly', 'stretch'];
  const getZeroAndEmpty = () => ['', '0', isArbitraryValue];
  const getBreaks = () => ['auto', 'avoid', 'all', 'avoid-page', 'page', 'left', 'right', 'column'];
  const getNumberAndArbitrary = () => [isNumber, isArbitraryValue];
  return {
    cacheSize: 500,
    separator: ':',
    theme: {
      colors: [isAny],
      spacing: [isLength, isArbitraryLength],
      blur: ['none', '', isTshirtSize, isArbitraryValue],
      brightness: getNumberAndArbitrary(),
      borderColor: [colors],
      borderRadius: ['none', '', 'full', isTshirtSize, isArbitraryValue],
      borderSpacing: getSpacingWithArbitrary(),
      borderWidth: getLengthWithEmptyAndArbitrary(),
      contrast: getNumberAndArbitrary(),
      grayscale: getZeroAndEmpty(),
      hueRotate: getNumberAndArbitrary(),
      invert: getZeroAndEmpty(),
      gap: getSpacingWithArbitrary(),
      gradientColorStops: [colors],
      gradientColorStopPositions: [isPercent, isArbitraryLength],
      inset: getSpacingWithAutoAndArbitrary(),
      margin: getSpacingWithAutoAndArbitrary(),
      opacity: getNumberAndArbitrary(),
      padding: getSpacingWithArbitrary(),
      saturate: getNumberAndArbitrary(),
      scale: getNumberAndArbitrary(),
      sepia: getZeroAndEmpty(),
      skew: getNumberAndArbitrary(),
      space: getSpacingWithArbitrary(),
      translate: getSpacingWithArbitrary(),
    },
    classGroups: {
      // Layout
      /**
       * Aspect Ratio
       * @see https://tailwindcss.com/docs/aspect-ratio
       */
      aspect: [
        {
          aspect: ['auto', 'square', 'video', isArbitraryValue],
        },
      ],
      /**
       * Container
       * @see https://tailwindcss.com/docs/container
       */
      container: ['container'],
      /**
       * Columns
       * @see https://tailwindcss.com/docs/columns
       */
      columns: [
        {
          columns: [isTshirtSize],
        },
      ],
      /**
       * Break After
       * @see https://tailwindcss.com/docs/break-after
       */
      'break-after': [
        {
          'break-after': getBreaks(),
        },
      ],
      /**
       * Break Before
       * @see https://tailwindcss.com/docs/break-before
       */
      'break-before': [
        {
          'break-before': getBreaks(),
        },
      ],
      /**
       * Break Inside
       * @see https://tailwindcss.com/docs/break-inside
       */
      'break-inside': [
        {
          'break-inside': ['auto', 'avoid', 'avoid-page', 'avoid-column'],
        },
      ],
      /**
       * Box Decoration Break
       * @see https://tailwindcss.com/docs/box-decoration-break
       */
      'box-decoration': [
        {
          'box-decoration': ['slice', 'clone'],
        },
      ],
      /**
       * Box Sizing
       * @see https://tailwindcss.com/docs/box-sizing
       */
      box: [
        {
          box: ['border', 'content'],
        },
      ],
      /**
       * Display
       * @see https://tailwindcss.com/docs/display
       */
      display: [
        'block',
        'inline-block',
        'inline',
        'flex',
        'inline-flex',
        'table',
        'inline-table',
        'table-caption',
        'table-cell',
        'table-column',
        'table-column-group',
        'table-footer-group',
        'table-header-group',
        'table-row-group',
        'table-row',
        'flow-root',
        'grid',
        'inline-grid',
        'contents',
        'list-item',
        'hidden',
      ],
      /**
       * Floats
       * @see https://tailwindcss.com/docs/float
       */
      float: [
        {
          float: ['right', 'left', 'none', 'start', 'end'],
        },
      ],
      /**
       * Clear
       * @see https://tailwindcss.com/docs/clear
       */
      clear: [
        {
          clear: ['left', 'right', 'both', 'none', 'start', 'end'],
        },
      ],
      /**
       * Isolation
       * @see https://tailwindcss.com/docs/isolation
       */
      isolation: ['isolate', 'isolation-auto'],
      /**
       * Object Fit
       * @see https://tailwindcss.com/docs/object-fit
       */
      'object-fit': [
        {
          object: ['contain', 'cover', 'fill', 'none', 'scale-down'],
        },
      ],
      /**
       * Object Position
       * @see https://tailwindcss.com/docs/object-position
       */
      'object-position': [
        {
          object: [...getPositions(), isArbitraryValue],
        },
      ],
      /**
       * Overflow
       * @see https://tailwindcss.com/docs/overflow
       */
      overflow: [
        {
          overflow: getOverflow(),
        },
      ],
      /**
       * Overflow X
       * @see https://tailwindcss.com/docs/overflow
       */
      'overflow-x': [
        {
          'overflow-x': getOverflow(),
        },
      ],
      /**
       * Overflow Y
       * @see https://tailwindcss.com/docs/overflow
       */
      'overflow-y': [
        {
          'overflow-y': getOverflow(),
        },
      ],
      /**
       * Overscroll Behavior
       * @see https://tailwindcss.com/docs/overscroll-behavior
       */
      overscroll: [
        {
          overscroll: getOverscroll(),
        },
      ],
      /**
       * Overscroll Behavior X
       * @see https://tailwindcss.com/docs/overscroll-behavior
       */
      'overscroll-x': [
        {
          'overscroll-x': getOverscroll(),
        },
      ],
      /**
       * Overscroll Behavior Y
       * @see https://tailwindcss.com/docs/overscroll-behavior
       */
      'overscroll-y': [
        {
          'overscroll-y': getOverscroll(),
        },
      ],
      /**
       * Position
       * @see https://tailwindcss.com/docs/position
       */
      position: ['static', 'fixed', 'absolute', 'relative', 'sticky'],
      /**
       * Top / Right / Bottom / Left
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      inset: [
        {
          inset: [inset],
        },
      ],
      /**
       * Right / Left
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      'inset-x': [
        {
          'inset-x': [inset],
        },
      ],
      /**
       * Top / Bottom
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      'inset-y': [
        {
          'inset-y': [inset],
        },
      ],
      /**
       * Start
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      start: [
        {
          start: [inset],
        },
      ],
      /**
       * End
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      end: [
        {
          end: [inset],
        },
      ],
      /**
       * Top
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      top: [
        {
          top: [inset],
        },
      ],
      /**
       * Right
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      right: [
        {
          right: [inset],
        },
      ],
      /**
       * Bottom
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      bottom: [
        {
          bottom: [inset],
        },
      ],
      /**
       * Left
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      left: [
        {
          left: [inset],
        },
      ],
      /**
       * Visibility
       * @see https://tailwindcss.com/docs/visibility
       */
      visibility: ['visible', 'invisible', 'collapse'],
      /**
       * Z-Index
       * @see https://tailwindcss.com/docs/z-index
       */
      z: [
        {
          z: ['auto', isInteger, isArbitraryValue],
        },
      ],
      // Flexbox and Grid
      /**
       * Flex Basis
       * @see https://tailwindcss.com/docs/flex-basis
       */
      basis: [
        {
          basis: getSpacingWithAutoAndArbitrary(),
        },
      ],
      /**
       * Flex Direction
       * @see https://tailwindcss.com/docs/flex-direction
       */
      'flex-direction': [
        {
          flex: ['row', 'row-reverse', 'col', 'col-reverse'],
        },
      ],
      /**
       * Flex Wrap
       * @see https://tailwindcss.com/docs/flex-wrap
       */
      'flex-wrap': [
        {
          flex: ['wrap', 'wrap-reverse', 'nowrap'],
        },
      ],
      /**
       * Flex
       * @see https://tailwindcss.com/docs/flex
       */
      flex: [
        {
          flex: ['1', 'auto', 'initial', 'none', isArbitraryValue],
        },
      ],
      /**
       * Flex Grow
       * @see https://tailwindcss.com/docs/flex-grow
       */
      grow: [
        {
          grow: getZeroAndEmpty(),
        },
      ],
      /**
       * Flex Shrink
       * @see https://tailwindcss.com/docs/flex-shrink
       */
      shrink: [
        {
          shrink: getZeroAndEmpty(),
        },
      ],
      /**
       * Order
       * @see https://tailwindcss.com/docs/order
       */
      order: [
        {
          order: ['first', 'last', 'none', isInteger, isArbitraryValue],
        },
      ],
      /**
       * Grid Template Columns
       * @see https://tailwindcss.com/docs/grid-template-columns
       */
      'grid-cols': [
        {
          'grid-cols': [isAny],
        },
      ],
      /**
       * Grid Column Start / End
       * @see https://tailwindcss.com/docs/grid-column
       */
      'col-start-end': [
        {
          col: [
            'auto',
            {
              span: ['full', isInteger, isArbitraryValue],
            },
            isArbitraryValue,
          ],
        },
      ],
      /**
       * Grid Column Start
       * @see https://tailwindcss.com/docs/grid-column
       */
      'col-start': [
        {
          'col-start': getNumberWithAutoAndArbitrary(),
        },
      ],
      /**
       * Grid Column End
       * @see https://tailwindcss.com/docs/grid-column
       */
      'col-end': [
        {
          'col-end': getNumberWithAutoAndArbitrary(),
        },
      ],
      /**
       * Grid Template Rows
       * @see https://tailwindcss.com/docs/grid-template-rows
       */
      'grid-rows': [
        {
          'grid-rows': [isAny],
        },
      ],
      /**
       * Grid Row Start / End
       * @see https://tailwindcss.com/docs/grid-row
       */
      'row-start-end': [
        {
          row: [
            'auto',
            {
              span: [isInteger, isArbitraryValue],
            },
            isArbitraryValue,
          ],
        },
      ],
      /**
       * Grid Row Start
       * @see https://tailwindcss.com/docs/grid-row
       */
      'row-start': [
        {
          'row-start': getNumberWithAutoAndArbitrary(),
        },
      ],
      /**
       * Grid Row End
       * @see https://tailwindcss.com/docs/grid-row
       */
      'row-end': [
        {
          'row-end': getNumberWithAutoAndArbitrary(),
        },
      ],
      /**
       * Grid Auto Flow
       * @see https://tailwindcss.com/docs/grid-auto-flow
       */
      'grid-flow': [
        {
          'grid-flow': ['row', 'col', 'dense', 'row-dense', 'col-dense'],
        },
      ],
      /**
       * Grid Auto Columns
       * @see https://tailwindcss.com/docs/grid-auto-columns
       */
      'auto-cols': [
        {
          'auto-cols': ['auto', 'min', 'max', 'fr', isArbitraryValue],
        },
      ],
      /**
       * Grid Auto Rows
       * @see https://tailwindcss.com/docs/grid-auto-rows
       */
      'auto-rows': [
        {
          'auto-rows': ['auto', 'min', 'max', 'fr', isArbitraryValue],
        },
      ],
      /**
       * Gap
       * @see https://tailwindcss.com/docs/gap
       */
      gap: [
        {
          gap: [gap],
        },
      ],
      /**
       * Gap X
       * @see https://tailwindcss.com/docs/gap
       */
      'gap-x': [
        {
          'gap-x': [gap],
        },
      ],
      /**
       * Gap Y
       * @see https://tailwindcss.com/docs/gap
       */
      'gap-y': [
        {
          'gap-y': [gap],
        },
      ],
      /**
       * Justify Content
       * @see https://tailwindcss.com/docs/justify-content
       */
      'justify-content': [
        {
          justify: ['normal', ...getAlign()],
        },
      ],
      /**
       * Justify Items
       * @see https://tailwindcss.com/docs/justify-items
       */
      'justify-items': [
        {
          'justify-items': ['start', 'end', 'center', 'stretch'],
        },
      ],
      /**
       * Justify Self
       * @see https://tailwindcss.com/docs/justify-self
       */
      'justify-self': [
        {
          'justify-self': ['auto', 'start', 'end', 'center', 'stretch'],
        },
      ],
      /**
       * Align Content
       * @see https://tailwindcss.com/docs/align-content
       */
      'align-content': [
        {
          content: ['normal', ...getAlign(), 'baseline'],
        },
      ],
      /**
       * Align Items
       * @see https://tailwindcss.com/docs/align-items
       */
      'align-items': [
        {
          items: ['start', 'end', 'center', 'baseline', 'stretch'],
        },
      ],
      /**
       * Align Self
       * @see https://tailwindcss.com/docs/align-self
       */
      'align-self': [
        {
          self: ['auto', 'start', 'end', 'center', 'stretch', 'baseline'],
        },
      ],
      /**
       * Place Content
       * @see https://tailwindcss.com/docs/place-content
       */
      'place-content': [
        {
          'place-content': [...getAlign(), 'baseline'],
        },
      ],
      /**
       * Place Items
       * @see https://tailwindcss.com/docs/place-items
       */
      'place-items': [
        {
          'place-items': ['start', 'end', 'center', 'baseline', 'stretch'],
        },
      ],
      /**
       * Place Self
       * @see https://tailwindcss.com/docs/place-self
       */
      'place-self': [
        {
          'place-self': ['auto', 'start', 'end', 'center', 'stretch'],
        },
      ],
      // Spacing
      /**
       * Padding
       * @see https://tailwindcss.com/docs/padding
       */
      p: [
        {
          p: [padding],
        },
      ],
      /**
       * Padding X
       * @see https://tailwindcss.com/docs/padding
       */
      px: [
        {
          px: [padding],
        },
      ],
      /**
       * Padding Y
       * @see https://tailwindcss.com/docs/padding
       */
      py: [
        {
          py: [padding],
        },
      ],
      /**
       * Padding Start
       * @see https://tailwindcss.com/docs/padding
       */
      ps: [
        {
          ps: [padding],
        },
      ],
      /**
       * Padding End
       * @see https://tailwindcss.com/docs/padding
       */
      pe: [
        {
          pe: [padding],
        },
      ],
      /**
       * Padding Top
       * @see https://tailwindcss.com/docs/padding
       */
      pt: [
        {
          pt: [padding],
        },
      ],
      /**
       * Padding Right
       * @see https://tailwindcss.com/docs/padding
       */
      pr: [
        {
          pr: [padding],
        },
      ],
      /**
       * Padding Bottom
       * @see https://tailwindcss.com/docs/padding
       */
      pb: [
        {
          pb: [padding],
        },
      ],
      /**
       * Padding Left
       * @see https://tailwindcss.com/docs/padding
       */
      pl: [
        {
          pl: [padding],
        },
      ],
      /**
       * Margin
       * @see https://tailwindcss.com/docs/margin
       */
      m: [
        {
          m: [margin],
        },
      ],
      /**
       * Margin X
       * @see https://tailwindcss.com/docs/margin
       */
      mx: [
        {
          mx: [margin],
        },
      ],
      /**
       * Margin Y
       * @see https://tailwindcss.com/docs/margin
       */
      my: [
        {
          my: [margin],
        },
      ],
      /**
       * Margin Start
       * @see https://tailwindcss.com/docs/margin
       */
      ms: [
        {
          ms: [margin],
        },
      ],
      /**
       * Margin End
       * @see https://tailwindcss.com/docs/margin
       */
      me: [
        {
          me: [margin],
        },
      ],
      /**
       * Margin Top
       * @see https://tailwindcss.com/docs/margin
       */
      mt: [
        {
          mt: [margin],
        },
      ],
      /**
       * Margin Right
       * @see https://tailwindcss.com/docs/margin
       */
      mr: [
        {
          mr: [margin],
        },
      ],
      /**
       * Margin Bottom
       * @see https://tailwindcss.com/docs/margin
       */
      mb: [
        {
          mb: [margin],
        },
      ],
      /**
       * Margin Left
       * @see https://tailwindcss.com/docs/margin
       */
      ml: [
        {
          ml: [margin],
        },
      ],
      /**
       * Space Between X
       * @see https://tailwindcss.com/docs/space
       */
      'space-x': [
        {
          'space-x': [space],
        },
      ],
      /**
       * Space Between X Reverse
       * @see https://tailwindcss.com/docs/space
       */
      'space-x-reverse': ['space-x-reverse'],
      /**
       * Space Between Y
       * @see https://tailwindcss.com/docs/space
       */
      'space-y': [
        {
          'space-y': [space],
        },
      ],
      /**
       * Space Between Y Reverse
       * @see https://tailwindcss.com/docs/space
       */
      'space-y-reverse': ['space-y-reverse'],
      // Sizing
      /**
       * Width
       * @see https://tailwindcss.com/docs/width
       */
      w: [
        {
          w: ['auto', 'min', 'max', 'fit', 'svw', 'lvw', 'dvw', isArbitraryValue, spacing],
        },
      ],
      /**
       * Min-Width
       * @see https://tailwindcss.com/docs/min-width
       */
      'min-w': [
        {
          'min-w': [isArbitraryValue, spacing, 'min', 'max', 'fit'],
        },
      ],
      /**
       * Max-Width
       * @see https://tailwindcss.com/docs/max-width
       */
      'max-w': [
        {
          'max-w': [
            isArbitraryValue,
            spacing,
            'none',
            'full',
            'min',
            'max',
            'fit',
            'prose',
            {
              screen: [isTshirtSize],
            },
            isTshirtSize,
          ],
        },
      ],
      /**
       * Height
       * @see https://tailwindcss.com/docs/height
       */
      h: [
        {
          h: [isArbitraryValue, spacing, 'auto', 'min', 'max', 'fit', 'svh', 'lvh', 'dvh'],
        },
      ],
      /**
       * Min-Height
       * @see https://tailwindcss.com/docs/min-height
       */
      'min-h': [
        {
          'min-h': [isArbitraryValue, spacing, 'min', 'max', 'fit', 'svh', 'lvh', 'dvh'],
        },
      ],
      /**
       * Max-Height
       * @see https://tailwindcss.com/docs/max-height
       */
      'max-h': [
        {
          'max-h': [isArbitraryValue, spacing, 'min', 'max', 'fit', 'svh', 'lvh', 'dvh'],
        },
      ],
      /**
       * Size
       * @see https://tailwindcss.com/docs/size
       */
      size: [
        {
          size: [isArbitraryValue, spacing, 'auto', 'min', 'max', 'fit'],
        },
      ],
      // Typography
      /**
       * Font Size
       * @see https://tailwindcss.com/docs/font-size
       */
      'font-size': [
        {
          text: ['base', isTshirtSize, isArbitraryLength],
        },
      ],
      /**
       * Font Smoothing
       * @see https://tailwindcss.com/docs/font-smoothing
       */
      'font-smoothing': ['antialiased', 'subpixel-antialiased'],
      /**
       * Font Style
       * @see https://tailwindcss.com/docs/font-style
       */
      'font-style': ['italic', 'not-italic'],
      /**
       * Font Weight
       * @see https://tailwindcss.com/docs/font-weight
       */
      'font-weight': [
        {
          font: [
            'thin',
            'extralight',
            'light',
            'normal',
            'medium',
            'semibold',
            'bold',
            'extrabold',
            'black',
            isArbitraryNumber,
          ],
        },
      ],
      /**
       * Font Family
       * @see https://tailwindcss.com/docs/font-family
       */
      'font-family': [
        {
          font: [isAny],
        },
      ],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      'fvn-normal': ['normal-nums'],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      'fvn-ordinal': ['ordinal'],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      'fvn-slashed-zero': ['slashed-zero'],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      'fvn-figure': ['lining-nums', 'oldstyle-nums'],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      'fvn-spacing': ['proportional-nums', 'tabular-nums'],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      'fvn-fraction': ['diagonal-fractions', 'stacked-fractions'],
      /**
       * Letter Spacing
       * @see https://tailwindcss.com/docs/letter-spacing
       */
      tracking: [
        {
          tracking: ['tighter', 'tight', 'normal', 'wide', 'wider', 'widest', isArbitraryValue],
        },
      ],
      /**
       * Line Clamp
       * @see https://tailwindcss.com/docs/line-clamp
       */
      'line-clamp': [
        {
          'line-clamp': ['none', isNumber, isArbitraryNumber],
        },
      ],
      /**
       * Line Height
       * @see https://tailwindcss.com/docs/line-height
       */
      leading: [
        {
          leading: ['none', 'tight', 'snug', 'normal', 'relaxed', 'loose', isLength, isArbitraryValue],
        },
      ],
      /**
       * List Style Image
       * @see https://tailwindcss.com/docs/list-style-image
       */
      'list-image': [
        {
          'list-image': ['none', isArbitraryValue],
        },
      ],
      /**
       * List Style Type
       * @see https://tailwindcss.com/docs/list-style-type
       */
      'list-style-type': [
        {
          list: ['none', 'disc', 'decimal', isArbitraryValue],
        },
      ],
      /**
       * List Style Position
       * @see https://tailwindcss.com/docs/list-style-position
       */
      'list-style-position': [
        {
          list: ['inside', 'outside'],
        },
      ],
      /**
       * Placeholder Color
       * @deprecated since Tailwind CSS v3.0.0
       * @see https://tailwindcss.com/docs/placeholder-color
       */
      'placeholder-color': [
        {
          placeholder: [colors],
        },
      ],
      /**
       * Placeholder Opacity
       * @see https://tailwindcss.com/docs/placeholder-opacity
       */
      'placeholder-opacity': [
        {
          'placeholder-opacity': [opacity],
        },
      ],
      /**
       * Text Alignment
       * @see https://tailwindcss.com/docs/text-align
       */
      'text-alignment': [
        {
          text: ['left', 'center', 'right', 'justify', 'start', 'end'],
        },
      ],
      /**
       * Text Color
       * @see https://tailwindcss.com/docs/text-color
       */
      'text-color': [
        {
          text: [colors],
        },
      ],
      /**
       * Text Opacity
       * @see https://tailwindcss.com/docs/text-opacity
       */
      'text-opacity': [
        {
          'text-opacity': [opacity],
        },
      ],
      /**
       * Text Decoration
       * @see https://tailwindcss.com/docs/text-decoration
       */
      'text-decoration': ['underline', 'overline', 'line-through', 'no-underline'],
      /**
       * Text Decoration Style
       * @see https://tailwindcss.com/docs/text-decoration-style
       */
      'text-decoration-style': [
        {
          decoration: [...getLineStyles(), 'wavy'],
        },
      ],
      /**
       * Text Decoration Thickness
       * @see https://tailwindcss.com/docs/text-decoration-thickness
       */
      'text-decoration-thickness': [
        {
          decoration: ['auto', 'from-font', isLength, isArbitraryLength],
        },
      ],
      /**
       * Text Underline Offset
       * @see https://tailwindcss.com/docs/text-underline-offset
       */
      'underline-offset': [
        {
          'underline-offset': ['auto', isLength, isArbitraryValue],
        },
      ],
      /**
       * Text Decoration Color
       * @see https://tailwindcss.com/docs/text-decoration-color
       */
      'text-decoration-color': [
        {
          decoration: [colors],
        },
      ],
      /**
       * Text Transform
       * @see https://tailwindcss.com/docs/text-transform
       */
      'text-transform': ['uppercase', 'lowercase', 'capitalize', 'normal-case'],
      /**
       * Text Overflow
       * @see https://tailwindcss.com/docs/text-overflow
       */
      'text-overflow': ['truncate', 'text-ellipsis', 'text-clip'],
      /**
       * Text Wrap
       * @see https://tailwindcss.com/docs/text-wrap
       */
      'text-wrap': [
        {
          text: ['wrap', 'nowrap', 'balance', 'pretty'],
        },
      ],
      /**
       * Text Indent
       * @see https://tailwindcss.com/docs/text-indent
       */
      indent: [
        {
          indent: getSpacingWithArbitrary(),
        },
      ],
      /**
       * Vertical Alignment
       * @see https://tailwindcss.com/docs/vertical-align
       */
      'vertical-align': [
        {
          align: [
            'baseline',
            'top',
            'middle',
            'bottom',
            'text-top',
            'text-bottom',
            'sub',
            'super',
            isArbitraryValue,
          ],
        },
      ],
      /**
       * Whitespace
       * @see https://tailwindcss.com/docs/whitespace
       */
      whitespace: [
        {
          whitespace: ['normal', 'nowrap', 'pre', 'pre-line', 'pre-wrap', 'break-spaces'],
        },
      ],
      /**
       * Word Break
       * @see https://tailwindcss.com/docs/word-break
       */
      break: [
        {
          break: ['normal', 'words', 'all', 'keep'],
        },
      ],
      /**
       * Hyphens
       * @see https://tailwindcss.com/docs/hyphens
       */
      hyphens: [
        {
          hyphens: ['none', 'manual', 'auto'],
        },
      ],
      /**
       * Content
       * @see https://tailwindcss.com/docs/content
       */
      content: [
        {
          content: ['none', isArbitraryValue],
        },
      ],
      // Backgrounds
      /**
       * Background Attachment
       * @see https://tailwindcss.com/docs/background-attachment
       */
      'bg-attachment': [
        {
          bg: ['fixed', 'local', 'scroll'],
        },
      ],
      /**
       * Background Clip
       * @see https://tailwindcss.com/docs/background-clip
       */
      'bg-clip': [
        {
          'bg-clip': ['border', 'padding', 'content', 'text'],
        },
      ],
      /**
       * Background Opacity
       * @deprecated since Tailwind CSS v3.0.0
       * @see https://tailwindcss.com/docs/background-opacity
       */
      'bg-opacity': [
        {
          'bg-opacity': [opacity],
        },
      ],
      /**
       * Background Origin
       * @see https://tailwindcss.com/docs/background-origin
       */
      'bg-origin': [
        {
          'bg-origin': ['border', 'padding', 'content'],
        },
      ],
      /**
       * Background Position
       * @see https://tailwindcss.com/docs/background-position
       */
      'bg-position': [
        {
          bg: [...getPositions(), isArbitraryPosition],
        },
      ],
      /**
       * Background Repeat
       * @see https://tailwindcss.com/docs/background-repeat
       */
      'bg-repeat': [
        {
          bg: [
            'no-repeat',
            {
              repeat: ['', 'x', 'y', 'round', 'space'],
            },
          ],
        },
      ],
      /**
       * Background Size
       * @see https://tailwindcss.com/docs/background-size
       */
      'bg-size': [
        {
          bg: ['auto', 'cover', 'contain', isArbitrarySize],
        },
      ],
      /**
       * Background Image
       * @see https://tailwindcss.com/docs/background-image
       */
      'bg-image': [
        {
          bg: [
            'none',
            {
              'gradient-to': ['t', 'tr', 'r', 'br', 'b', 'bl', 'l', 'tl'],
            },
            isArbitraryImage,
          ],
        },
      ],
      /**
       * Background Color
       * @see https://tailwindcss.com/docs/background-color
       */
      'bg-color': [
        {
          bg: [colors],
        },
      ],
      /**
       * Gradient Color Stops From Position
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      'gradient-from-pos': [
        {
          from: [gradientColorStopPositions],
        },
      ],
      /**
       * Gradient Color Stops Via Position
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      'gradient-via-pos': [
        {
          via: [gradientColorStopPositions],
        },
      ],
      /**
       * Gradient Color Stops To Position
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      'gradient-to-pos': [
        {
          to: [gradientColorStopPositions],
        },
      ],
      /**
       * Gradient Color Stops From
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      'gradient-from': [
        {
          from: [gradientColorStops],
        },
      ],
      /**
       * Gradient Color Stops Via
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      'gradient-via': [
        {
          via: [gradientColorStops],
        },
      ],
      /**
       * Gradient Color Stops To
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      'gradient-to': [
        {
          to: [gradientColorStops],
        },
      ],
      // Borders
      /**
       * Border Radius
       * @see https://tailwindcss.com/docs/border-radius
       */
      rounded: [
        {
          rounded: [borderRadius],
        },
      ],
      /**
       * Border Radius Start
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-s': [
        {
          'rounded-s': [borderRadius],
        },
      ],
      /**
       * Border Radius End
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-e': [
        {
          'rounded-e': [borderRadius],
        },
      ],
      /**
       * Border Radius Top
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-t': [
        {
          'rounded-t': [borderRadius],
        },
      ],
      /**
       * Border Radius Right
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-r': [
        {
          'rounded-r': [borderRadius],
        },
      ],
      /**
       * Border Radius Bottom
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-b': [
        {
          'rounded-b': [borderRadius],
        },
      ],
      /**
       * Border Radius Left
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-l': [
        {
          'rounded-l': [borderRadius],
        },
      ],
      /**
       * Border Radius Start Start
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-ss': [
        {
          'rounded-ss': [borderRadius],
        },
      ],
      /**
       * Border Radius Start End
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-se': [
        {
          'rounded-se': [borderRadius],
        },
      ],
      /**
       * Border Radius End End
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-ee': [
        {
          'rounded-ee': [borderRadius],
        },
      ],
      /**
       * Border Radius End Start
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-es': [
        {
          'rounded-es': [borderRadius],
        },
      ],
      /**
       * Border Radius Top Left
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-tl': [
        {
          'rounded-tl': [borderRadius],
        },
      ],
      /**
       * Border Radius Top Right
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-tr': [
        {
          'rounded-tr': [borderRadius],
        },
      ],
      /**
       * Border Radius Bottom Right
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-br': [
        {
          'rounded-br': [borderRadius],
        },
      ],
      /**
       * Border Radius Bottom Left
       * @see https://tailwindcss.com/docs/border-radius
       */
      'rounded-bl': [
        {
          'rounded-bl': [borderRadius],
        },
      ],
      /**
       * Border Width
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w': [
        {
          border: [borderWidth],
        },
      ],
      /**
       * Border Width X
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-x': [
        {
          'border-x': [borderWidth],
        },
      ],
      /**
       * Border Width Y
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-y': [
        {
          'border-y': [borderWidth],
        },
      ],
      /**
       * Border Width Start
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-s': [
        {
          'border-s': [borderWidth],
        },
      ],
      /**
       * Border Width End
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-e': [
        {
          'border-e': [borderWidth],
        },
      ],
      /**
       * Border Width Top
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-t': [
        {
          'border-t': [borderWidth],
        },
      ],
      /**
       * Border Width Right
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-r': [
        {
          'border-r': [borderWidth],
        },
      ],
      /**
       * Border Width Bottom
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-b': [
        {
          'border-b': [borderWidth],
        },
      ],
      /**
       * Border Width Left
       * @see https://tailwindcss.com/docs/border-width
       */
      'border-w-l': [
        {
          'border-l': [borderWidth],
        },
      ],
      /**
       * Border Opacity
       * @see https://tailwindcss.com/docs/border-opacity
       */
      'border-opacity': [
        {
          'border-opacity': [opacity],
        },
      ],
      /**
       * Border Style
       * @see https://tailwindcss.com/docs/border-style
       */
      'border-style': [
        {
          border: [...getLineStyles(), 'hidden'],
        },
      ],
      /**
       * Divide Width X
       * @see https://tailwindcss.com/docs/divide-width
       */
      'divide-x': [
        {
          'divide-x': [borderWidth],
        },
      ],
      /**
       * Divide Width X Reverse
       * @see https://tailwindcss.com/docs/divide-width
       */
      'divide-x-reverse': ['divide-x-reverse'],
      /**
       * Divide Width Y
       * @see https://tailwindcss.com/docs/divide-width
       */
      'divide-y': [
        {
          'divide-y': [borderWidth],
        },
      ],
      /**
       * Divide Width Y Reverse
       * @see https://tailwindcss.com/docs/divide-width
       */
      'divide-y-reverse': ['divide-y-reverse'],
      /**
       * Divide Opacity
       * @see https://tailwindcss.com/docs/divide-opacity
       */
      'divide-opacity': [
        {
          'divide-opacity': [opacity],
        },
      ],
      /**
       * Divide Style
       * @see https://tailwindcss.com/docs/divide-style
       */
      'divide-style': [
        {
          divide: getLineStyles(),
        },
      ],
      /**
       * Border Color
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color': [
        {
          border: [borderColor],
        },
      ],
      /**
       * Border Color X
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-x': [
        {
          'border-x': [borderColor],
        },
      ],
      /**
       * Border Color Y
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-y': [
        {
          'border-y': [borderColor],
        },
      ],
      /**
       * Border Color S
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-s': [
        {
          'border-s': [borderColor],
        },
      ],
      /**
       * Border Color E
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-e': [
        {
          'border-e': [borderColor],
        },
      ],
      /**
       * Border Color Top
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-t': [
        {
          'border-t': [borderColor],
        },
      ],
      /**
       * Border Color Right
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-r': [
        {
          'border-r': [borderColor],
        },
      ],
      /**
       * Border Color Bottom
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-b': [
        {
          'border-b': [borderColor],
        },
      ],
      /**
       * Border Color Left
       * @see https://tailwindcss.com/docs/border-color
       */
      'border-color-l': [
        {
          'border-l': [borderColor],
        },
      ],
      /**
       * Divide Color
       * @see https://tailwindcss.com/docs/divide-color
       */
      'divide-color': [
        {
          divide: [borderColor],
        },
      ],
      /**
       * Outline Style
       * @see https://tailwindcss.com/docs/outline-style
       */
      'outline-style': [
        {
          outline: ['', ...getLineStyles()],
        },
      ],
      /**
       * Outline Offset
       * @see https://tailwindcss.com/docs/outline-offset
       */
      'outline-offset': [
        {
          'outline-offset': [isLength, isArbitraryValue],
        },
      ],
      /**
       * Outline Width
       * @see https://tailwindcss.com/docs/outline-width
       */
      'outline-w': [
        {
          outline: [isLength, isArbitraryLength],
        },
      ],
      /**
       * Outline Color
       * @see https://tailwindcss.com/docs/outline-color
       */
      'outline-color': [
        {
          outline: [colors],
        },
      ],
      /**
       * Ring Width
       * @see https://tailwindcss.com/docs/ring-width
       */
      'ring-w': [
        {
          ring: getLengthWithEmptyAndArbitrary(),
        },
      ],
      /**
       * Ring Width Inset
       * @see https://tailwindcss.com/docs/ring-width
       */
      'ring-w-inset': ['ring-inset'],
      /**
       * Ring Color
       * @see https://tailwindcss.com/docs/ring-color
       */
      'ring-color': [
        {
          ring: [colors],
        },
      ],
      /**
       * Ring Opacity
       * @see https://tailwindcss.com/docs/ring-opacity
       */
      'ring-opacity': [
        {
          'ring-opacity': [opacity],
        },
      ],
      /**
       * Ring Offset Width
       * @see https://tailwindcss.com/docs/ring-offset-width
       */
      'ring-offset-w': [
        {
          'ring-offset': [isLength, isArbitraryLength],
        },
      ],
      /**
       * Ring Offset Color
       * @see https://tailwindcss.com/docs/ring-offset-color
       */
      'ring-offset-color': [
        {
          'ring-offset': [colors],
        },
      ],
      // Effects
      /**
       * Box Shadow
       * @see https://tailwindcss.com/docs/box-shadow
       */
      shadow: [
        {
          shadow: ['', 'inner', 'none', isTshirtSize, isArbitraryShadow],
        },
      ],
      /**
       * Box Shadow Color
       * @see https://tailwindcss.com/docs/box-shadow-color
       */
      'shadow-color': [
        {
          shadow: [isAny],
        },
      ],
      /**
       * Opacity
       * @see https://tailwindcss.com/docs/opacity
       */
      opacity: [
        {
          opacity: [opacity],
        },
      ],
      /**
       * Mix Blend Mode
       * @see https://tailwindcss.com/docs/mix-blend-mode
       */
      'mix-blend': [
        {
          'mix-blend': [...getBlendModes(), 'plus-lighter', 'plus-darker'],
        },
      ],
      /**
       * Background Blend Mode
       * @see https://tailwindcss.com/docs/background-blend-mode
       */
      'bg-blend': [
        {
          'bg-blend': getBlendModes(),
        },
      ],
      // Filters
      /**
       * Filter
       * @deprecated since Tailwind CSS v3.0.0
       * @see https://tailwindcss.com/docs/filter
       */
      filter: [
        {
          filter: ['', 'none'],
        },
      ],
      /**
       * Blur
       * @see https://tailwindcss.com/docs/blur
       */
      blur: [
        {
          blur: [blur],
        },
      ],
      /**
       * Brightness
       * @see https://tailwindcss.com/docs/brightness
       */
      brightness: [
        {
          brightness: [brightness],
        },
      ],
      /**
       * Contrast
       * @see https://tailwindcss.com/docs/contrast
       */
      contrast: [
        {
          contrast: [contrast],
        },
      ],
      /**
       * Drop Shadow
       * @see https://tailwindcss.com/docs/drop-shadow
       */
      'drop-shadow': [
        {
          'drop-shadow': ['', 'none', isTshirtSize, isArbitraryValue],
        },
      ],
      /**
       * Grayscale
       * @see https://tailwindcss.com/docs/grayscale
       */
      grayscale: [
        {
          grayscale: [grayscale],
        },
      ],
      /**
       * Hue Rotate
       * @see https://tailwindcss.com/docs/hue-rotate
       */
      'hue-rotate': [
        {
          'hue-rotate': [hueRotate],
        },
      ],
      /**
       * Invert
       * @see https://tailwindcss.com/docs/invert
       */
      invert: [
        {
          invert: [invert],
        },
      ],
      /**
       * Saturate
       * @see https://tailwindcss.com/docs/saturate
       */
      saturate: [
        {
          saturate: [saturate],
        },
      ],
      /**
       * Sepia
       * @see https://tailwindcss.com/docs/sepia
       */
      sepia: [
        {
          sepia: [sepia],
        },
      ],
      /**
       * Backdrop Filter
       * @deprecated since Tailwind CSS v3.0.0
       * @see https://tailwindcss.com/docs/backdrop-filter
       */
      'backdrop-filter': [
        {
          'backdrop-filter': ['', 'none'],
        },
      ],
      /**
       * Backdrop Blur
       * @see https://tailwindcss.com/docs/backdrop-blur
       */
      'backdrop-blur': [
        {
          'backdrop-blur': [blur],
        },
      ],
      /**
       * Backdrop Brightness
       * @see https://tailwindcss.com/docs/backdrop-brightness
       */
      'backdrop-brightness': [
        {
          'backdrop-brightness': [brightness],
        },
      ],
      /**
       * Backdrop Contrast
       * @see https://tailwindcss.com/docs/backdrop-contrast
       */
      'backdrop-contrast': [
        {
          'backdrop-contrast': [contrast],
        },
      ],
      /**
       * Backdrop Grayscale
       * @see https://tailwindcss.com/docs/backdrop-grayscale
       */
      'backdrop-grayscale': [
        {
          'backdrop-grayscale': [grayscale],
        },
      ],
      /**
       * Backdrop Hue Rotate
       * @see https://tailwindcss.com/docs/backdrop-hue-rotate
       */
      'backdrop-hue-rotate': [
        {
          'backdrop-hue-rotate': [hueRotate],
        },
      ],
      /**
       * Backdrop Invert
       * @see https://tailwindcss.com/docs/backdrop-invert
       */
      'backdrop-invert': [
        {
          'backdrop-invert': [invert],
        },
      ],
      /**
       * Backdrop Opacity
       * @see https://tailwindcss.com/docs/backdrop-opacity
       */
      'backdrop-opacity': [
        {
          'backdrop-opacity': [opacity],
        },
      ],
      /**
       * Backdrop Saturate
       * @see https://tailwindcss.com/docs/backdrop-saturate
       */
      'backdrop-saturate': [
        {
          'backdrop-saturate': [saturate],
        },
      ],
      /**
       * Backdrop Sepia
       * @see https://tailwindcss.com/docs/backdrop-sepia
       */
      'backdrop-sepia': [
        {
          'backdrop-sepia': [sepia],
        },
      ],
      // Tables
      /**
       * Border Collapse
       * @see https://tailwindcss.com/docs/border-collapse
       */
      'border-collapse': [
        {
          border: ['collapse', 'separate'],
        },
      ],
      /**
       * Border Spacing
       * @see https://tailwindcss.com/docs/border-spacing
       */
      'border-spacing': [
        {
          'border-spacing': [borderSpacing],
        },
      ],
      /**
       * Border Spacing X
       * @see https://tailwindcss.com/docs/border-spacing
       */
      'border-spacing-x': [
        {
          'border-spacing-x': [borderSpacing],
        },
      ],
      /**
       * Border Spacing Y
       * @see https://tailwindcss.com/docs/border-spacing
       */
      'border-spacing-y': [
        {
          'border-spacing-y': [borderSpacing],
        },
      ],
      /**
       * Table Layout
       * @see https://tailwindcss.com/docs/table-layout
       */
      'table-layout': [
        {
          table: ['auto', 'fixed'],
        },
      ],
      /**
       * Caption Side
       * @see https://tailwindcss.com/docs/caption-side
       */
      caption: [
        {
          caption: ['top', 'bottom'],
        },
      ],
      // Transitions and Animation
      /**
       * Tranisition Property
       * @see https://tailwindcss.com/docs/transition-property
       */
      transition: [
        {
          transition: ['none', 'all', '', 'colors', 'opacity', 'shadow', 'transform', isArbitraryValue],
        },
      ],
      /**
       * Transition Duration
       * @see https://tailwindcss.com/docs/transition-duration
       */
      duration: [
        {
          duration: getNumberAndArbitrary(),
        },
      ],
      /**
       * Transition Timing Function
       * @see https://tailwindcss.com/docs/transition-timing-function
       */
      ease: [
        {
          ease: ['linear', 'in', 'out', 'in-out', isArbitraryValue],
        },
      ],
      /**
       * Transition Delay
       * @see https://tailwindcss.com/docs/transition-delay
       */
      delay: [
        {
          delay: getNumberAndArbitrary(),
        },
      ],
      /**
       * Animation
       * @see https://tailwindcss.com/docs/animation
       */
      animate: [
        {
          animate: ['none', 'spin', 'ping', 'pulse', 'bounce', isArbitraryValue],
        },
      ],
      // Transforms
      /**
       * Transform
       * @see https://tailwindcss.com/docs/transform
       */
      transform: [
        {
          transform: ['', 'gpu', 'none'],
        },
      ],
      /**
       * Scale
       * @see https://tailwindcss.com/docs/scale
       */
      scale: [
        {
          scale: [scale],
        },
      ],
      /**
       * Scale X
       * @see https://tailwindcss.com/docs/scale
       */
      'scale-x': [
        {
          'scale-x': [scale],
        },
      ],
      /**
       * Scale Y
       * @see https://tailwindcss.com/docs/scale
       */
      'scale-y': [
        {
          'scale-y': [scale],
        },
      ],
      /**
       * Rotate
       * @see https://tailwindcss.com/docs/rotate
       */
      rotate: [
        {
          rotate: [isInteger, isArbitraryValue],
        },
      ],
      /**
       * Translate X
       * @see https://tailwindcss.com/docs/translate
       */
      'translate-x': [
        {
          'translate-x': [translate],
        },
      ],
      /**
       * Translate Y
       * @see https://tailwindcss.com/docs/translate
       */
      'translate-y': [
        {
          'translate-y': [translate],
        },
      ],
      /**
       * Skew X
       * @see https://tailwindcss.com/docs/skew
       */
      'skew-x': [
        {
          'skew-x': [skew],
        },
      ],
      /**
       * Skew Y
       * @see https://tailwindcss.com/docs/skew
       */
      'skew-y': [
        {
          'skew-y': [skew],
        },
      ],
      /**
       * Transform Origin
       * @see https://tailwindcss.com/docs/transform-origin
       */
      'transform-origin': [
        {
          origin: [
            'center',
            'top',
            'top-right',
            'right',
            'bottom-right',
            'bottom',
            'bottom-left',
            'left',
            'top-left',
            isArbitraryValue,
          ],
        },
      ],
      // Interactivity
      /**
       * Accent Color
       * @see https://tailwindcss.com/docs/accent-color
       */
      accent: [
        {
          accent: ['auto', colors],
        },
      ],
      /**
       * Appearance
       * @see https://tailwindcss.com/docs/appearance
       */
      appearance: [
        {
          appearance: ['none', 'auto'],
        },
      ],
      /**
       * Cursor
       * @see https://tailwindcss.com/docs/cursor
       */
      cursor: [
        {
          cursor: [
            'auto',
            'default',
            'pointer',
            'wait',
            'text',
            'move',
            'help',
            'not-allowed',
            'none',
            'context-menu',
            'progress',
            'cell',
            'crosshair',
            'vertical-text',
            'alias',
            'copy',
            'no-drop',
            'grab',
            'grabbing',
            'all-scroll',
            'col-resize',
            'row-resize',
            'n-resize',
            'e-resize',
            's-resize',
            'w-resize',
            'ne-resize',
            'nw-resize',
            'se-resize',
            'sw-resize',
            'ew-resize',
            'ns-resize',
            'nesw-resize',
            'nwse-resize',
            'zoom-in',
            'zoom-out',
            isArbitraryValue,
          ],
        },
      ],
      /**
       * Caret Color
       * @see https://tailwindcss.com/docs/just-in-time-mode#caret-color-utilities
       */
      'caret-color': [
        {
          caret: [colors],
        },
      ],
      /**
       * Pointer Events
       * @see https://tailwindcss.com/docs/pointer-events
       */
      'pointer-events': [
        {
          'pointer-events': ['none', 'auto'],
        },
      ],
      /**
       * Resize
       * @see https://tailwindcss.com/docs/resize
       */
      resize: [
        {
          resize: ['none', 'y', 'x', ''],
        },
      ],
      /**
       * Scroll Behavior
       * @see https://tailwindcss.com/docs/scroll-behavior
       */
      'scroll-behavior': [
        {
          scroll: ['auto', 'smooth'],
        },
      ],
      /**
       * Scroll Margin
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-m': [
        {
          'scroll-m': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin X
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-mx': [
        {
          'scroll-mx': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin Y
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-my': [
        {
          'scroll-my': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin Start
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-ms': [
        {
          'scroll-ms': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin End
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-me': [
        {
          'scroll-me': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin Top
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-mt': [
        {
          'scroll-mt': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin Right
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-mr': [
        {
          'scroll-mr': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin Bottom
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-mb': [
        {
          'scroll-mb': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Margin Left
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      'scroll-ml': [
        {
          'scroll-ml': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-p': [
        {
          'scroll-p': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding X
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-px': [
        {
          'scroll-px': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding Y
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-py': [
        {
          'scroll-py': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding Start
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-ps': [
        {
          'scroll-ps': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding End
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-pe': [
        {
          'scroll-pe': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding Top
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-pt': [
        {
          'scroll-pt': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding Right
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-pr': [
        {
          'scroll-pr': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding Bottom
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-pb': [
        {
          'scroll-pb': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Padding Left
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      'scroll-pl': [
        {
          'scroll-pl': getSpacingWithArbitrary(),
        },
      ],
      /**
       * Scroll Snap Align
       * @see https://tailwindcss.com/docs/scroll-snap-align
       */
      'snap-align': [
        {
          snap: ['start', 'end', 'center', 'align-none'],
        },
      ],
      /**
       * Scroll Snap Stop
       * @see https://tailwindcss.com/docs/scroll-snap-stop
       */
      'snap-stop': [
        {
          snap: ['normal', 'always'],
        },
      ],
      /**
       * Scroll Snap Type
       * @see https://tailwindcss.com/docs/scroll-snap-type
       */
      'snap-type': [
        {
          snap: ['none', 'x', 'y', 'both'],
        },
      ],
      /**
       * Scroll Snap Type Strictness
       * @see https://tailwindcss.com/docs/scroll-snap-type
       */
      'snap-strictness': [
        {
          snap: ['mandatory', 'proximity'],
        },
      ],
      /**
       * Touch Action
       * @see https://tailwindcss.com/docs/touch-action
       */
      touch: [
        {
          touch: ['auto', 'none', 'manipulation'],
        },
      ],
      /**
       * Touch Action X
       * @see https://tailwindcss.com/docs/touch-action
       */
      'touch-x': [
        {
          'touch-pan': ['x', 'left', 'right'],
        },
      ],
      /**
       * Touch Action Y
       * @see https://tailwindcss.com/docs/touch-action
       */
      'touch-y': [
        {
          'touch-pan': ['y', 'up', 'down'],
        },
      ],
      /**
       * Touch Action Pinch Zoom
       * @see https://tailwindcss.com/docs/touch-action
       */
      'touch-pz': ['touch-pinch-zoom'],
      /**
       * User Select
       * @see https://tailwindcss.com/docs/user-select
       */
      select: [
        {
          select: ['none', 'text', 'all', 'auto'],
        },
      ],
      /**
       * Will Change
       * @see https://tailwindcss.com/docs/will-change
       */
      'will-change': [
        {
          'will-change': ['auto', 'scroll', 'contents', 'transform', isArbitraryValue],
        },
      ],
      // SVG
      /**
       * Fill
       * @see https://tailwindcss.com/docs/fill
       */
      fill: [
        {
          fill: [colors, 'none'],
        },
      ],
      /**
       * Stroke Width
       * @see https://tailwindcss.com/docs/stroke-width
       */
      'stroke-w': [
        {
          stroke: [isLength, isArbitraryLength, isArbitraryNumber],
        },
      ],
      /**
       * Stroke
       * @see https://tailwindcss.com/docs/stroke
       */
      stroke: [
        {
          stroke: [colors, 'none'],
        },
      ],
      // Accessibility
      /**
       * Screen Readers
       * @see https://tailwindcss.com/docs/screen-readers
       */
      sr: ['sr-only', 'not-sr-only'],
      /**
       * Forced Color Adjust
       * @see https://tailwindcss.com/docs/forced-color-adjust
       */
      'forced-color-adjust': [
        {
          'forced-color-adjust': ['auto', 'none'],
        },
      ],
    },
    conflictingClassGroups: {
      overflow: ['overflow-x', 'overflow-y'],
      overscroll: ['overscroll-x', 'overscroll-y'],
      inset: ['inset-x', 'inset-y', 'start', 'end', 'top', 'right', 'bottom', 'left'],
      'inset-x': ['right', 'left'],
      'inset-y': ['top', 'bottom'],
      flex: ['basis', 'grow', 'shrink'],
      gap: ['gap-x', 'gap-y'],
      p: ['px', 'py', 'ps', 'pe', 'pt', 'pr', 'pb', 'pl'],
      px: ['pr', 'pl'],
      py: ['pt', 'pb'],
      m: ['mx', 'my', 'ms', 'me', 'mt', 'mr', 'mb', 'ml'],
      mx: ['mr', 'ml'],
      my: ['mt', 'mb'],
      size: ['w', 'h'],
      'font-size': ['leading'],
      'fvn-normal': ['fvn-ordinal', 'fvn-slashed-zero', 'fvn-figure', 'fvn-spacing', 'fvn-fraction'],
      'fvn-ordinal': ['fvn-normal'],
      'fvn-slashed-zero': ['fvn-normal'],
      'fvn-figure': ['fvn-normal'],
      'fvn-spacing': ['fvn-normal'],
      'fvn-fraction': ['fvn-normal'],
      'line-clamp': ['display', 'overflow'],
      rounded: [
        'rounded-s',
        'rounded-e',
        'rounded-t',
        'rounded-r',
        'rounded-b',
        'rounded-l',
        'rounded-ss',
        'rounded-se',
        'rounded-ee',
        'rounded-es',
        'rounded-tl',
        'rounded-tr',
        'rounded-br',
        'rounded-bl',
      ],
      'rounded-s': ['rounded-ss', 'rounded-es'],
      'rounded-e': ['rounded-se', 'rounded-ee'],
      'rounded-t': ['rounded-tl', 'rounded-tr'],
      'rounded-r': ['rounded-tr', 'rounded-br'],
      'rounded-b': ['rounded-br', 'rounded-bl'],
      'rounded-l': ['rounded-tl', 'rounded-bl'],
      'border-spacing': ['border-spacing-x', 'border-spacing-y'],
      'border-w': ['border-w-s', 'border-w-e', 'border-w-t', 'border-w-r', 'border-w-b', 'border-w-l'],
      'border-w-x': ['border-w-r', 'border-w-l'],
      'border-w-y': ['border-w-t', 'border-w-b'],
      'border-color': [
        'border-color-s',
        'border-color-e',
        'border-color-t',
        'border-color-r',
        'border-color-b',
        'border-color-l',
      ],
      'border-color-x': ['border-color-r', 'border-color-l'],
      'border-color-y': ['border-color-t', 'border-color-b'],
      'scroll-m': [
        'scroll-mx',
        'scroll-my',
        'scroll-ms',
        'scroll-me',
        'scroll-mt',
        'scroll-mr',
        'scroll-mb',
        'scroll-ml',
      ],
      'scroll-mx': ['scroll-mr', 'scroll-ml'],
      'scroll-my': ['scroll-mt', 'scroll-mb'],
      'scroll-p': [
        'scroll-px',
        'scroll-py',
        'scroll-ps',
        'scroll-pe',
        'scroll-pt',
        'scroll-pr',
        'scroll-pb',
        'scroll-pl',
      ],
      'scroll-px': ['scroll-pr', 'scroll-pl'],
      'scroll-py': ['scroll-pt', 'scroll-pb'],
      touch: ['touch-x', 'touch-y', 'touch-pz'],
      'touch-x': ['touch'],
      'touch-y': ['touch'],
      'touch-pz': ['touch'],
    },
    conflictingClassGroupModifiers: {
      'font-size': ['leading'],
    },
  };
};
var twMerge = /* @__PURE__ */ createTailwindMerge(getDefaultConfig);

// ../web/src/lib/cn.js
function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// ../web/src/features/invoices/constants.js
var INVOICE_STATUS = {
  draft: { label: 'Draft', tone: 'slate', dot: 'bg-slate-400' },
  approved: { label: 'Approved', tone: 'purple', dot: 'bg-purple-500' },
  sent: { label: 'Sent', tone: 'blue', dot: 'bg-blue-500' },
  partial: { label: 'Part-paid', tone: 'amber', dot: 'bg-amber-500' },
  paid: { label: 'Paid', tone: 'green', dot: 'bg-emerald-500' },
  overdue: { label: 'Overdue', tone: 'red', dot: 'bg-rose-500' },
  void: { label: 'Void', tone: 'slate', dot: 'bg-slate-300' },
};

// ../web/src/features/invoices/InvoiceTemplates.jsx
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
var INVOICE_TEMPLATES = [
  { id: 'editorial', name: 'Editorial', desc: 'Serif masthead \xB7 amount-due panel' },
  { id: 'corporate', name: 'Corporate', desc: 'Ruled table \xB7 blue accent' },
  { id: 'minimal', name: 'Minimal', desc: 'Swiss \xB7 whitespace \xB7 mono' },
  { id: 'bold', name: 'Bold', desc: 'Dark header \xB7 big amount' },
  { id: 'sidebar', name: 'Sidebar', desc: 'Statement \xB7 dark rail' },
  { id: 'premium', name: 'Premium', desc: 'Boutique \xB7 warm paper' },
];
var serif = { fontFamily: '"Newsreader", Georgia, serif' };
var mono = { fontFamily: '"JetBrains Mono", ui-monospace, monospace' };
var sans = { fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' };
var round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
var aud = (n) =>
  '$' + Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
var audPlain = (n) =>
  Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
var fmtDate = (s) => {
  if (!s) return '\u2014';
  const d = s instanceof Date ? s : new Date(s);
  return Number.isNaN(d.getTime())
    ? '\u2014'
    : d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
};
var STATUS_PRESET = {
  paid: { key: 'paid', ink: '#047857', soft: '#ECFDF5', line: '#A7F3D0' },
  overdue: { key: 'overdue', ink: '#b91c1c', soft: '#FEF2F2', line: '#FECACA' },
  partial: { key: 'partial', ink: '#b45309', soft: '#FFFBEB', line: '#FDE68A' },
  due: { key: 'due', ink: '#1d4ed8', soft: '#EFF6FF', line: '#BFDBFE' },
};
function statusOf(invoice) {
  const s = invoice.status;
  const base =
    STATUS_PRESET[s === 'paid' ? 'paid' : s === 'overdue' ? 'overdue' : s === 'partial' ? 'partial' : 'due'];
  return { ...base, short: (INVOICE_STATUS[s]?.label || s || 'Draft').toUpperCase() };
}
function prep({ invoice, businessSettings, workspace, balance, od }) {
  const bs = businessSettings || {};
  const split = (v) =>
    String(v || '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
  const seller = {
    name: workspace?.name || bs.business_name || 'Your business',
    abn: bs.abn || bs.abn_acn || '',
    addr: split(bs.business_address),
    email: bs.business_email || '',
    phone: bs.business_phone || '',
    logoUrl: workspace?.logo_url || null,
  };
  const buyer = {
    name: invoice.customer_name || '',
    addr: split(invoice.customer_address),
    email: invoice.customer_email || '',
  };
  const rows = (invoice.items || []).map((it) => {
    const amount = Number(it.amount ?? Number(it.quantity) * Number(it.rate)) || 0;
    const gst =
      it.gst_amount != null ? Number(it.gst_amount) : it.gst_status === 'gst' ? round2(amount * 0.1) : 0;
    return {
      name: it.description,
      sku: it.sku || null,
      qty: Number(it.quantity) || 0,
      unit: Number(it.rate) || 0,
      amount,
      gst,
    };
  });
  const pay = {
    account: bs.bank_account_name || '',
    bsb: bs.bank_bsb || '',
    acct: bs.bank_account_number || '',
    billerCode: bs.bpay_biller_code || '',
    ref: invoice.invoice_number || '',
  };
  const hasEft = !!(pay.bsb || pay.acct);
  const hasBpay = !!pay.billerCode;
  const paid = invoice.status === 'paid';
  const dueNoteShort = paid
    ? 'Paid in full'
    : od > 0
      ? `${od} days overdue`
      : invoice.due_date
        ? `Due ${fmtDate(invoice.due_date)}`
        : '';
  return {
    bs,
    seller,
    buyer,
    rows,
    pay,
    hasEft,
    hasBpay,
    hasPay: hasEft || hasBpay,
    paid,
    dueNoteShort,
    subtotal: Number(invoice.subtotal) || 0,
    gst: Number(invoice.gst_total) || 0,
    total: Number(invoice.total) || 0,
    balance,
    payUrl: `${seller.name} \xB7 ${invoice.invoice_number} \xB7 ${aud(invoice.total)}`,
    footer: bs.invoice_footer || invoice.notes || '',
  };
}
function Mark({ size = 22, stroke = '#fff', sw = 2.1 }) {
  return /* @__PURE__ */ jsxs('svg', {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke,
    strokeWidth: sw,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    children: [
      /* @__PURE__ */ jsx('path', { d: 'M12 2 L20 7 L12 12 L4 7 Z' }),
      /* @__PURE__ */ jsx('path', { d: 'M4 7 v6 l8 5 8 -5 V7', opacity: '0.55' }),
    ],
  });
}
function BrandMark({ seller, size = 44, dark = true }) {
  if (seller.logoUrl) {
    return /* @__PURE__ */ jsx('img', {
      src: seller.logoUrl,
      alt: seller.name,
      style: { height: size, width: size, objectFit: 'contain' },
      className: 'rounded-xl bg-white',
    });
  }
  return /* @__PURE__ */ jsx('div', {
    className: 'rounded-xl flex items-center justify-center shrink-0',
    style: { width: size, height: size, background: dark ? '#13171F' : 'rgba(255,255,255,0.1)' },
    children: /* @__PURE__ */ jsx(Mark, { size: Math.round(size * 0.5) }),
  });
}
function LineThumb({ name, className }) {
  return /* @__PURE__ */ jsx('div', {
    className: cn('flex items-center justify-center bg-slate-100 text-slate-500 shrink-0', className),
    children: /* @__PURE__ */ jsx('span', {
      className: 'text-[11px] font-bold',
      children: (name || '?').trim()[0]?.toUpperCase(),
    }),
  });
}
function Micro({ children, style, className }) {
  return /* @__PURE__ */ jsx('p', {
    className: cn('text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400', className),
    style,
    children,
  });
}
function StatusStamp({ st }) {
  return /* @__PURE__ */ jsxs('span', {
    className:
      'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]',
    style: { color: st.ink, background: st.soft, border: `1px solid ${st.line}` },
    children: [
      /* @__PURE__ */ jsx('span', { className: 'w-1.5 h-1.5 rounded-full', style: { background: st.ink } }),
      st.short,
    ],
  });
}
function PayQR({ url, size = 78, fg = '#13171F' }) {
  const N = 25;
  const cell = size / N;
  let h = 2166136261;
  for (let i = 0; i < url.length; i++) {
    h ^= url.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = (x, y) => {
    let v = (h ^ (x * 73856093) ^ (y * 19349663)) >>> 0;
    v = Math.imul(v ^ (v >>> 15), 2246822519);
    v ^= v >>> 13;
    return ((v >>> 0) % 100) / 100;
  };
  const isFinder = (x, y) => {
    const inBox = (ox, oy) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    return inBox(0, 0) || inBox(N - 7, 0) || inBox(0, N - 7);
  };
  const finderOn = (x, y) => {
    const local = (ox, oy) => {
      const r2 = Math.max(Math.abs(x - ox - 3), Math.abs(y - oy - 3));
      return r2 === 2 ? false : r2 <= 1 || r2 === 3;
    };
    if (x < 7 && y < 7) return local(0, 0);
    if (x >= N - 7 && y < 7) return local(N - 7, 0);
    if (x < 7 && y >= N - 7) return local(0, N - 7);
    return false;
  };
  const rects = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const on = isFinder(x, y) ? finderOn(x, y) : rand(x, y) > 0.52;
      if (on)
        rects.push(
          /* @__PURE__ */ jsx(
            'rect',
            {
              x: (x * cell).toFixed(2),
              y: (y * cell).toFixed(2),
              width: cell.toFixed(2),
              height: cell.toFixed(2),
              fill: fg,
            },
            x + '-' + y,
          ),
        );
    }
  return /* @__PURE__ */ jsxs('svg', {
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    style: { display: 'block' },
    shapeRendering: 'crispEdges',
    children: [/* @__PURE__ */ jsx('rect', { width: size, height: size, fill: '#fff' }), rects],
  });
}
function TplEditorial(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  return /* @__PURE__ */ jsxs('div', {
    className: 'bg-white text-slate-900 relative',
    style: { ...sans, minHeight: '100%' },
    children: [
      /* @__PURE__ */ jsx('div', {
        className: 'absolute top-0 left-0 right-0 h-1',
        style: { background: '#13171F' },
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[52px] pt-[30px] pb-3 flex items-start justify-between gap-6',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'flex items-start gap-3.5 min-w-0',
            children: [
              /* @__PURE__ */ jsx(BrandMark, { seller: d.seller, size: 44 }),
              /* @__PURE__ */ jsxs('div', {
                className: 'min-w-0',
                children: [
                  /* @__PURE__ */ jsx('h1', {
                    className: 'text-[22px] leading-none tracking-tight',
                    style: { ...serif, fontWeight: 600 },
                    children: d.seller.name,
                  }),
                  d.seller.abn &&
                    /* @__PURE__ */ jsxs('p', {
                      className: 'text-[10px] text-slate-400 mt-2',
                      style: mono,
                      children: ['ABN ', d.seller.abn],
                    }),
                ],
              }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'text-right shrink-0',
            children: [
              /* @__PURE__ */ jsx('p', {
                className: 'text-[30px] leading-none tracking-tight',
                style: { ...serif, fontWeight: 400, fontStyle: 'italic' },
                children: 'Tax Invoice',
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'flex items-center justify-end gap-2.5 mt-2.5',
                children: [
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[11px] px-2 py-1 rounded-md bg-slate-100 text-slate-700',
                    style: mono,
                    children: invoice.invoice_number,
                  }),
                  /* @__PURE__ */ jsx(StatusStamp, { st }),
                ],
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsx('div', { className: 'mx-[52px] border-t border-slate-100' }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[52px] py-3 grid grid-cols-[1.1fr_1fr_1.1fr] gap-6',
        children: [
          /* @__PURE__ */ jsxs('div', {
            children: [
              /* @__PURE__ */ jsx(Micro, { children: 'Billed to' }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[15px] font-semibold mt-2 tracking-tight',
                children: d.buyer.name,
              }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[11.5px] text-slate-600 mt-1.5 leading-snug',
                children: d.buyer.addr.map((l, i) => /* @__PURE__ */ jsx('p', { children: l }, i)),
              }),
              d.buyer.email &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11px] text-slate-500 mt-1',
                  children: d.buyer.email,
                }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            children: [
              /* @__PURE__ */ jsx(Micro, { children: 'Details' }),
              /* @__PURE__ */ jsx('dl', {
                className: 'mt-2 space-y-1.5',
                children: [
                  ['Issued', fmtDate(invoice.issue_date)],
                  ['Due', fmtDate(invoice.due_date)],
                  invoice.terms && ['Terms', invoice.terms],
                ]
                  .filter(Boolean)
                  .map(([k, v]) =>
                    /* @__PURE__ */ jsxs(
                      'div',
                      {
                        className: 'flex items-baseline justify-between gap-3',
                        children: [
                          /* @__PURE__ */ jsx('dt', { className: 'text-[11px] text-slate-400', children: k }),
                          /* @__PURE__ */ jsx('dd', {
                            className: 'text-[11.5px] font-medium text-slate-700 tabular-nums',
                            children: v,
                          }),
                        ],
                      },
                      k,
                    ),
                  ),
              }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'rounded-xl p-4 flex flex-col justify-between',
            style: { background: st.soft, border: `1px solid ${st.line}` },
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'flex items-center justify-between',
                children: [
                  /* @__PURE__ */ jsx(Micro, {
                    style: { color: st.ink, opacity: 0.85 },
                    children: d.paid ? 'Amount paid' : 'Amount due',
                  }),
                  d.dueNoteShort &&
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[10px] font-semibold',
                      style: { color: st.ink },
                      children: d.dueNoteShort,
                    }),
                ],
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[36px] leading-none tracking-tight mt-2.5 tabular-nums',
                style: { ...serif, fontWeight: 600, color: st.ink },
                children: aud(d.paid ? d.total : d.balance),
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[10.5px] mt-2',
                style: { color: st.ink, opacity: 0.8 },
                children: d.paid
                  ? 'No balance outstanding \xB7 GST included'
                  : `${aud(d.total)} total \xB7 GST included`,
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[52px]',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'grid grid-cols-[1fr_64px_104px_92px_112px] gap-3 pb-2 border-b-2 border-slate-900',
            children: [
              /* @__PURE__ */ jsx(Micro, { children: 'Description' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Qty' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Unit (ex)' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'GST' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Amount (ex)' }),
            ],
          }),
          d.rows.map((r2, i) =>
            /* @__PURE__ */ jsxs(
              'div',
              {
                className:
                  'grid grid-cols-[1fr_64px_104px_92px_112px] gap-3 py-1.5 items-center border-b border-slate-100',
                children: [
                  /* @__PURE__ */ jsxs('div', {
                    className: 'flex items-center gap-3 min-w-0',
                    children: [
                      /* @__PURE__ */ jsx(LineThumb, { name: r2.name, className: 'rounded-lg w-9 h-9' }),
                      /* @__PURE__ */ jsxs('div', {
                        className: 'min-w-0',
                        children: [
                          /* @__PURE__ */ jsx('p', {
                            className: 'text-[12.5px] font-semibold tracking-tight truncate',
                            children: r2.name,
                          }),
                          r2.sku &&
                            /* @__PURE__ */ jsx('p', {
                              className: 'text-[10px] text-slate-400 mt-0.5 truncate',
                              style: mono,
                              children: r2.sku,
                            }),
                        ],
                      }),
                    ],
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[12px] text-right tabular-nums text-slate-600',
                    children: r2.qty,
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[12px] text-right tabular-nums text-slate-600',
                    children: r2.unit === 0 ? '\u2014' : audPlain(r2.unit),
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[12px] text-right tabular-nums text-slate-500',
                    children: r2.amount === 0 ? '\u2014' : audPlain(r2.gst),
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[12.5px] text-right tabular-nums font-semibold',
                    style: serif,
                    children: r2.amount === 0 ? 'Free' : audPlain(r2.amount),
                  }),
                ],
              },
              i,
            ),
          ),
        ],
      }),
      /* @__PURE__ */ jsx('div', {
        className: 'px-[52px] pt-3 flex justify-end',
        children: /* @__PURE__ */ jsxs('div', {
          className: 'w-[300px]',
          children: [
            [
              ['Subtotal (ex GST)', aud(d.subtotal)],
              ['GST 10%', aud(d.gst)],
            ].map(([k, v]) =>
              /* @__PURE__ */ jsxs(
                'div',
                {
                  className: 'flex items-baseline justify-between py-1',
                  children: [
                    /* @__PURE__ */ jsx('span', { className: 'text-[11.5px] text-slate-500', children: k }),
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[12.5px] tabular-nums font-medium text-slate-700',
                      children: v,
                    }),
                  ],
                },
                k,
              ),
            ),
            /* @__PURE__ */ jsxs('div', {
              className: 'flex items-baseline justify-between py-2 mt-1 border-t-2 border-slate-900',
              children: [
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[12px] font-semibold uppercase tracking-wider',
                  children: 'Total AUD',
                }),
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[20px] tabular-nums',
                  style: { ...serif, fontWeight: 600 },
                  children: aud(d.total),
                }),
              ],
            }),
            /* @__PURE__ */ jsxs('div', {
              className: 'flex items-baseline justify-between py-1.5 px-3 mt-1.5 rounded-lg',
              style: { background: st.soft },
              children: [
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[12px] font-bold uppercase tracking-wider',
                  style: { color: st.ink },
                  children: 'Balance due',
                }),
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[15px] tabular-nums font-bold',
                  style: { color: st.ink },
                  children: aud(d.balance),
                }),
              ],
            }),
          ],
        }),
      }),
      d.hasPay &&
        !d.paid &&
        /* @__PURE__ */ jsx('div', {
          className: 'px-[52px] pt-3',
          children: /* @__PURE__ */ jsxs('div', {
            className: 'rounded-xl border border-slate-200 overflow-hidden grid grid-cols-[1fr_1fr_auto]',
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'p-3.5 border-r border-slate-100',
                children: [
                  /* @__PURE__ */ jsx(Micro, { children: 'Bank transfer (EFT)' }),
                  /* @__PURE__ */ jsx('dl', {
                    className: 'mt-2.5 space-y-1',
                    children: [
                      d.pay.account && ['Account', d.pay.account],
                      d.pay.bsb && ['BSB', d.pay.bsb],
                      d.pay.acct && ['Account no.', d.pay.acct],
                      ['Reference', d.pay.ref],
                    ]
                      .filter(Boolean)
                      .map(([k, v]) =>
                        /* @__PURE__ */ jsxs(
                          'div',
                          {
                            className: 'flex items-baseline justify-between gap-4',
                            children: [
                              /* @__PURE__ */ jsx('dt', {
                                className: 'text-[10.5px] text-slate-400',
                                children: k,
                              }),
                              /* @__PURE__ */ jsx('dd', {
                                className: 'text-[11.5px] font-medium text-slate-700',
                                style: k === 'Account' ? null : mono,
                                children: v,
                              }),
                            ],
                          },
                          k,
                        ),
                      ),
                  }),
                ],
              }),
              /* @__PURE__ */ jsx('div', {
                className: 'p-3.5 border-r border-slate-100',
                children: d.hasBpay
                  ? /* @__PURE__ */ jsxs(Fragment, {
                      children: [
                        /* @__PURE__ */ jsx(Micro, { children: 'BPAY\xAE' }),
                        /* @__PURE__ */ jsx('dl', {
                          className: 'mt-2.5 space-y-1',
                          children: [
                            ['Biller code', d.pay.billerCode],
                            ['Ref', d.pay.ref],
                          ].map(([k, v]) =>
                            /* @__PURE__ */ jsxs(
                              'div',
                              {
                                className: 'flex items-baseline justify-between gap-4',
                                children: [
                                  /* @__PURE__ */ jsx('dt', {
                                    className: 'text-[10.5px] text-slate-400',
                                    children: k,
                                  }),
                                  /* @__PURE__ */ jsx('dd', {
                                    className: 'text-[11.5px] font-medium text-slate-700',
                                    style: mono,
                                    children: v,
                                  }),
                                ],
                              },
                              k,
                            ),
                          ),
                        }),
                      ],
                    })
                  : /* @__PURE__ */ jsx('p', {
                      className: 'text-[10px] text-slate-400 leading-snug',
                      children: 'Please pay by the due date and quote the reference above.',
                    }),
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'p-3.5 flex items-center gap-3.5',
                children: [
                  /* @__PURE__ */ jsx('div', {
                    className: 'p-1.5 rounded-lg border border-slate-200 bg-white shrink-0',
                    children: /* @__PURE__ */ jsx(PayQR, { url: d.payUrl, size: 78 }),
                  }),
                  /* @__PURE__ */ jsxs('div', {
                    children: [
                      /* @__PURE__ */ jsx(Micro, { children: 'Scan to pay' }),
                      /* @__PURE__ */ jsxs('p', {
                        className: 'text-[10px] text-slate-400 mt-2 leading-snug max-w-[120px]',
                        style: mono,
                        children: ['Ref ', d.pay.ref],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[52px] pt-4 pb-[20px] flex items-end justify-between gap-10',
        children: [
          /* @__PURE__ */ jsx('div', {
            className: 'max-w-[58%]',
            children:
              d.footer &&
              /* @__PURE__ */ jsxs(Fragment, {
                children: [
                  /* @__PURE__ */ jsx(Micro, { children: 'Notes' }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[11px] text-slate-500 mt-1.5 leading-snug whitespace-pre-wrap',
                    children: d.footer,
                  }),
                ],
              }),
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'text-right shrink-0',
            children: [
              d.seller.email &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[10.5px] text-slate-400',
                  children: d.seller.email,
                }),
              d.seller.phone &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[10.5px] text-slate-400',
                  children: d.seller.phone,
                }),
              /* @__PURE__ */ jsxs('p', {
                className: 'text-[10px] text-slate-300 mt-2',
                children: [invoice.invoice_number, ' \xB7 Generated by Elvera'],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function TplCorporate(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  const BLUE = '#1d4ed8';
  const cell = 'px-4 py-2.5 text-[12px]';
  return /* @__PURE__ */ jsxs('div', {
    className: 'bg-white text-slate-900 flex flex-col pb-[44px]',
    style: { ...sans, minHeight: '100%' },
    children: [
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[48px] pt-[40px] pb-6 flex items-start justify-between gap-6',
        style: { background: '#F8FAFC', borderBottom: `3px solid ${BLUE}` },
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'flex items-center gap-3.5 min-w-0',
            children: [
              /* @__PURE__ */ jsx(BrandMark, { seller: d.seller, size: 48 }),
              /* @__PURE__ */ jsxs('div', {
                className: 'min-w-0',
                children: [
                  /* @__PURE__ */ jsx('h1', {
                    className: 'text-[20px] font-extrabold tracking-tight leading-none truncate',
                    children: d.seller.name,
                  }),
                  d.seller.abn &&
                    /* @__PURE__ */ jsxs('p', {
                      className: 'text-[10px] text-slate-500 mt-1.5',
                      children: ['ABN ', d.seller.abn],
                    }),
                ],
              }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'text-right shrink-0',
            children: [
              /* @__PURE__ */ jsx('p', {
                className: 'text-[26px] font-extrabold tracking-tight uppercase',
                style: { color: BLUE, letterSpacing: '0.02em' },
                children: 'Tax Invoice',
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'mt-2 inline-grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-[11px]',
                children: [
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-slate-400 text-right',
                    children: 'Invoice',
                  }),
                  /* @__PURE__ */ jsx('span', {
                    className: 'font-semibold text-slate-800',
                    style: mono,
                    children: invoice.invoice_number,
                  }),
                  /* @__PURE__ */ jsx('span', { className: 'text-slate-400 text-right', children: 'Issued' }),
                  /* @__PURE__ */ jsx('span', {
                    className: 'font-medium text-slate-700',
                    children: fmtDate(invoice.issue_date),
                  }),
                  /* @__PURE__ */ jsx('span', { className: 'text-slate-400 text-right', children: 'Due' }),
                  /* @__PURE__ */ jsx('span', {
                    className: 'font-medium text-slate-700',
                    children: fmtDate(invoice.due_date),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[48px] py-6 grid grid-cols-2 gap-6',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'pr-6 border-r border-slate-100',
            children: [
              /* @__PURE__ */ jsx(Micro, { style: { color: BLUE }, children: 'From' }),
              /* @__PURE__ */ jsx('p', { className: 'text-[14px] font-bold mt-2', children: d.seller.name }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[11.5px] text-slate-600 mt-1 leading-snug',
                children: d.seller.addr.map((l, j) => /* @__PURE__ */ jsx('p', { children: l }, j)),
              }),
              d.seller.abn &&
                /* @__PURE__ */ jsxs('p', {
                  className: 'text-[10.5px] text-slate-500 mt-1.5',
                  children: ['ABN ', d.seller.abn],
                }),
              d.seller.email &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11px] text-slate-500',
                  children: d.seller.email,
                }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            children: [
              /* @__PURE__ */ jsx(Micro, { style: { color: BLUE }, children: 'Bill to' }),
              /* @__PURE__ */ jsx('p', { className: 'text-[14px] font-bold mt-2', children: d.buyer.name }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[11.5px] text-slate-600 mt-1 leading-snug',
                children: d.buyer.addr.map((l, j) => /* @__PURE__ */ jsx('p', { children: l }, j)),
              }),
              d.buyer.email &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11px] text-slate-500 mt-1.5',
                  children: d.buyer.email,
                }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsx('div', {
        className: 'px-[48px]',
        children: /* @__PURE__ */ jsxs('table', {
          className: 'w-full border-collapse',
          style: { border: '1px solid #E2E8F0' },
          children: [
            /* @__PURE__ */ jsx('thead', {
              children: /* @__PURE__ */ jsx('tr', {
                style: { background: '#0f172a' },
                children: ['Description', 'Qty', 'Unit (ex)', 'GST', 'Amount'].map((h, i) =>
                  /* @__PURE__ */ jsx(
                    'th',
                    {
                      className: cn(
                        cell,
                        'font-semibold text-white uppercase tracking-wider text-[10px]',
                        i === 0 ? 'text-left' : i === 1 ? 'text-center' : 'text-right',
                      ),
                      style: { width: [null, 56, 96, 84, 104][i] || void 0 },
                      children: h,
                    },
                    h,
                  ),
                ),
              }),
            }),
            /* @__PURE__ */ jsx('tbody', {
              children: d.rows.map((r2, i) =>
                /* @__PURE__ */ jsxs(
                  'tr',
                  {
                    style: { background: i % 2 ? '#F8FAFC' : '#fff', borderBottom: '1px solid #EEF2F7' },
                    children: [
                      /* @__PURE__ */ jsxs('td', {
                        className: cell,
                        children: [
                          /* @__PURE__ */ jsx('span', { className: 'font-semibold', children: r2.name }),
                          r2.sku &&
                            /* @__PURE__ */ jsx('span', {
                              className: 'text-slate-400 ml-2',
                              style: mono,
                              children: r2.sku,
                            }),
                        ],
                      }),
                      /* @__PURE__ */ jsx('td', {
                        className: cn(cell, 'text-center tabular-nums text-slate-600'),
                        children: r2.qty,
                      }),
                      /* @__PURE__ */ jsx('td', {
                        className: cn(cell, 'text-right tabular-nums text-slate-600'),
                        children: r2.unit === 0 ? '\u2014' : audPlain(r2.unit),
                      }),
                      /* @__PURE__ */ jsx('td', {
                        className: cn(cell, 'text-right tabular-nums text-slate-500'),
                        children: r2.amount === 0 ? '\u2014' : audPlain(r2.gst),
                      }),
                      /* @__PURE__ */ jsx('td', {
                        className: cn(cell, 'text-right tabular-nums font-semibold'),
                        children: r2.amount === 0 ? 'Free' : audPlain(r2.amount),
                      }),
                    ],
                  },
                  i,
                ),
              ),
            }),
          ],
        }),
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[48px] pt-5 flex items-start justify-between gap-8',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'rounded-lg px-4 py-3 mt-1',
            style: { background: st.soft, border: `1px solid ${st.line}`, minWidth: 220 },
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'flex items-center gap-2',
                children: [
                  /* @__PURE__ */ jsx(StatusStamp, { st }),
                  d.dueNoteShort &&
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[11px] font-semibold',
                      style: { color: st.ink },
                      children: d.dueNoteShort,
                    }),
                ],
              }),
              /* @__PURE__ */ jsxs('p', {
                className: 'text-[10.5px] text-slate-500 mt-2 leading-snug',
                children: [
                  'Reference',
                  ' ',
                  /* @__PURE__ */ jsx('span', {
                    style: mono,
                    className: 'text-slate-700',
                    children: invoice.invoice_number,
                  }),
                  ' ',
                  'on all payments.',
                  invoice.terms ? ` Terms: ${invoice.terms}.` : '',
                ],
              }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'w-[280px]',
            children: [
              [
                ['Subtotal (ex GST)', aud(d.subtotal)],
                ['GST 10%', aud(d.gst)],
              ].map(([k, v]) =>
                /* @__PURE__ */ jsxs(
                  'div',
                  {
                    className: 'flex items-baseline justify-between py-1.5 border-b border-slate-100',
                    children: [
                      /* @__PURE__ */ jsx('span', { className: 'text-[11.5px] text-slate-500', children: k }),
                      /* @__PURE__ */ jsx('span', {
                        className: 'text-[12.5px] tabular-nums font-medium',
                        children: v,
                      }),
                    ],
                  },
                  k,
                ),
              ),
              /* @__PURE__ */ jsxs('div', {
                className: 'flex items-baseline justify-between px-3 py-2.5 mt-2 rounded-md text-white',
                style: { background: BLUE },
                children: [
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[12px] font-bold uppercase tracking-wide',
                    children: 'Balance due',
                  }),
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[18px] font-extrabold tabular-nums',
                    children: aud(d.balance),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsx('div', { className: 'mt-auto' }),
      d.hasPay &&
        !d.paid &&
        /* @__PURE__ */ jsx('div', {
          className: 'px-[48px] pt-6',
          children: /* @__PURE__ */ jsxs('div', {
            className: 'rounded-lg p-5 grid grid-cols-[1fr_1fr_auto] gap-6',
            style: { background: '#F8FAFC', border: '1px solid #E2E8F0' },
            children: [
              /* @__PURE__ */ jsxs('div', {
                children: [
                  /* @__PURE__ */ jsx(Micro, { style: { color: BLUE }, children: 'Direct deposit' }),
                  /* @__PURE__ */ jsx('dl', {
                    className: 'mt-2 space-y-1',
                    children: [
                      d.pay.account && ['Account', d.pay.account],
                      d.pay.bsb && ['BSB', d.pay.bsb],
                      d.pay.acct && ['Account no.', d.pay.acct],
                    ]
                      .filter(Boolean)
                      .map(([k, v]) =>
                        /* @__PURE__ */ jsxs(
                          'div',
                          {
                            className: 'flex justify-between gap-3',
                            children: [
                              /* @__PURE__ */ jsx('dt', {
                                className: 'text-[10.5px] text-slate-400',
                                children: k,
                              }),
                              /* @__PURE__ */ jsx('dd', {
                                className: 'text-[11px] font-medium text-slate-700',
                                style: k === 'Account' ? null : mono,
                                children: v,
                              }),
                            ],
                          },
                          k,
                        ),
                      ),
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                children: [
                  d.hasBpay &&
                    /* @__PURE__ */ jsxs(Fragment, {
                      children: [
                        /* @__PURE__ */ jsx(Micro, { style: { color: BLUE }, children: 'BPAY\xAE' }),
                        /* @__PURE__ */ jsx('dl', {
                          className: 'mt-2 space-y-1',
                          children: [
                            ['Biller code', d.pay.billerCode],
                            ['Reference', d.pay.ref],
                          ].map(([k, v]) =>
                            /* @__PURE__ */ jsxs(
                              'div',
                              {
                                className: 'flex justify-between gap-3',
                                children: [
                                  /* @__PURE__ */ jsx('dt', {
                                    className: 'text-[10.5px] text-slate-400',
                                    children: k,
                                  }),
                                  /* @__PURE__ */ jsx('dd', {
                                    className: 'text-[11px] font-medium text-slate-700',
                                    style: mono,
                                    children: v,
                                  }),
                                ],
                              },
                              k,
                            ),
                          ),
                        }),
                      ],
                    }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[10px] text-slate-400 mt-2 leading-snug',
                    children: 'This document is a valid tax invoice for GST purposes.',
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'flex items-center gap-3 pl-6 border-l border-slate-200',
                children: [
                  /* @__PURE__ */ jsx('div', {
                    className: 'p-1 rounded border border-slate-200 bg-white',
                    children: /* @__PURE__ */ jsx(PayQR, { url: d.payUrl, size: 64, fg: BLUE }),
                  }),
                  /* @__PURE__ */ jsxs('div', {
                    children: [
                      /* @__PURE__ */ jsx(Micro, { style: { color: BLUE }, children: 'Pay online' }),
                      /* @__PURE__ */ jsxs('p', {
                        className: 'text-[10px] text-slate-500 mt-1.5 leading-snug',
                        style: mono,
                        children: ['Ref ', d.pay.ref],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        }),
    ],
  });
}
function TplMinimal(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  const row = 'grid grid-cols-[1fr_50px_96px_104px] gap-4';
  return /* @__PURE__ */ jsxs('div', {
    className: 'bg-white text-slate-900 flex flex-col pb-[44px]',
    style: { ...sans, minHeight: '100%' },
    children: [
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[64px] pt-[50px]',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'flex items-start justify-between',
            children: [
              /* @__PURE__ */ jsxs('div', {
                children: [
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[11px] tracking-[0.35em] uppercase text-slate-900 font-semibold',
                    children: d.seller.name,
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[10px] tracking-[0.2em] uppercase text-slate-400 mt-2',
                    style: mono,
                    children: 'Tax Invoice',
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'text-right',
                style: mono,
                children: [
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[11px] text-slate-900',
                    children: invoice.invoice_number,
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[10px] text-slate-400 mt-1',
                    children: fmtDate(invoice.issue_date),
                  }),
                ],
              }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'mt-8 flex items-end justify-between',
            children: [
              /* @__PURE__ */ jsxs('div', {
                children: [
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[10px] tracking-[0.2em] uppercase text-slate-400',
                    children: d.paid ? 'Paid' : 'Amount due',
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[56px] leading-[0.95] tracking-tight font-light tabular-nums mt-2',
                    style: serif,
                    children: aud(d.paid ? d.total : d.balance),
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'text-right pb-2',
                children: [
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[10px] uppercase tracking-[0.18em]',
                    style: { color: st.ink },
                    children: st.short,
                  }),
                  d.dueNoteShort &&
                    /* @__PURE__ */ jsx('p', {
                      className: 'text-[10px] text-slate-400 mt-1',
                      children: d.dueNoteShort,
                    }),
                  /* @__PURE__ */ jsxs('p', {
                    className: 'text-[10px] text-slate-400',
                    children: ['Due ', fmtDate(invoice.due_date)],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsx('div', { className: 'mx-[64px] mt-8 border-t border-slate-900' }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[64px] py-6 grid grid-cols-2 gap-16',
        children: [
          /* @__PURE__ */ jsxs('div', {
            children: [
              /* @__PURE__ */ jsx('p', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase text-slate-400',
                children: 'From',
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[13px] font-semibold mt-2.5',
                children: d.seller.name,
              }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[11px] text-slate-500 mt-1 leading-relaxed',
                children: d.seller.addr.map((l, j) => /* @__PURE__ */ jsx('p', { children: l }, j)),
              }),
              d.seller.abn &&
                /* @__PURE__ */ jsxs('p', {
                  className: 'text-[10px] text-slate-400 mt-2',
                  style: mono,
                  children: ['ABN ', d.seller.abn],
                }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            children: [
              /* @__PURE__ */ jsx('p', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase text-slate-400',
                children: 'To',
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[13px] font-semibold mt-2.5',
                children: d.buyer.name,
              }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[11px] text-slate-500 mt-1 leading-relaxed',
                children: d.buyer.addr.map((l, j) => /* @__PURE__ */ jsx('p', { children: l }, j)),
              }),
              d.buyer.email &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[10px] text-slate-400 mt-2',
                  children: d.buyer.email,
                }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[64px]',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: cn(row, 'pb-2.5 border-b border-slate-300'),
            children: [
              /* @__PURE__ */ jsx('span', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase text-slate-400',
                children: 'Item',
              }),
              /* @__PURE__ */ jsx('span', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase text-slate-400 text-right',
                children: 'Qty',
              }),
              /* @__PURE__ */ jsx('span', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase text-slate-400 text-right',
                children: 'Unit',
              }),
              /* @__PURE__ */ jsx('span', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase text-slate-400 text-right',
                children: 'Amount',
              }),
            ],
          }),
          d.rows.map((r2, i) =>
            /* @__PURE__ */ jsxs(
              'div',
              {
                className: cn(row, 'py-3 items-baseline border-b border-slate-100'),
                children: [
                  /* @__PURE__ */ jsxs('div', {
                    children: [
                      /* @__PURE__ */ jsx('p', { className: 'text-[12.5px] font-medium', children: r2.name }),
                      r2.sku &&
                        /* @__PURE__ */ jsx('p', {
                          className: 'text-[10px] text-slate-400 mt-0.5',
                          style: mono,
                          children: r2.sku,
                        }),
                    ],
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[12px] text-right tabular-nums text-slate-500',
                    children: r2.qty,
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[12px] text-right tabular-nums text-slate-500',
                    children: r2.unit === 0 ? '\u2014' : audPlain(r2.unit),
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[12.5px] text-right tabular-nums',
                    children: r2.amount === 0 ? 'Free' : audPlain(r2.amount),
                  }),
                ],
              },
              i,
            ),
          ),
        ],
      }),
      /* @__PURE__ */ jsx('div', {
        className: 'px-[64px] pt-6 flex justify-end',
        children: /* @__PURE__ */ jsxs('div', {
          className: 'w-[260px] space-y-2',
          children: [
            /* @__PURE__ */ jsxs('div', {
              className: 'flex justify-between',
              children: [
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[11px] text-slate-400',
                  children: 'Subtotal (ex GST)',
                }),
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[12px] tabular-nums',
                  children: aud(d.subtotal),
                }),
              ],
            }),
            /* @__PURE__ */ jsxs('div', {
              className: 'flex justify-between',
              children: [
                /* @__PURE__ */ jsx('span', { className: 'text-[11px] text-slate-400', children: 'GST 10%' }),
                /* @__PURE__ */ jsx('span', { className: 'text-[12px] tabular-nums', children: aud(d.gst) }),
              ],
            }),
            /* @__PURE__ */ jsxs('div', {
              className: 'flex justify-between pt-3 mt-1 border-t border-slate-900',
              children: [
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[12px] font-semibold uppercase tracking-wider',
                  children: 'Total',
                }),
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[16px] tabular-nums font-semibold',
                  style: serif,
                  children: aud(d.total),
                }),
              ],
            }),
            /* @__PURE__ */ jsxs('div', {
              className: 'flex justify-between',
              children: [
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[11px]',
                  style: { color: st.ink },
                  children: 'Balance due',
                }),
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[12px] tabular-nums font-semibold',
                  style: { color: st.ink },
                  children: aud(d.balance),
                }),
              ],
            }),
          ],
        }),
      }),
      /* @__PURE__ */ jsx('div', { className: 'mt-auto' }),
      d.hasPay &&
        /* @__PURE__ */ jsx('div', {
          className: 'px-[64px] pt-6',
          children: /* @__PURE__ */ jsxs('div', {
            className: 'border-t border-slate-200 pt-5 flex items-end justify-between gap-10',
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'grid grid-cols-2 gap-x-10 gap-y-1.5',
                children: [
                  [
                    d.pay.account && ['Bank', d.pay.account],
                    d.pay.bsb && ['BSB', d.pay.bsb],
                    d.pay.acct && ['Account', d.pay.acct],
                    d.hasBpay && ['BPAY', d.pay.billerCode],
                  ]
                    .filter(Boolean)
                    .map(([k, v]) =>
                      /* @__PURE__ */ jsxs(
                        'div',
                        {
                          children: [
                            /* @__PURE__ */ jsx('p', {
                              className: 'text-[9px] tracking-[0.18em] uppercase text-slate-400',
                              children: k,
                            }),
                            /* @__PURE__ */ jsx('p', {
                              className: 'text-[11px] text-slate-700 mt-0.5',
                              style: k === 'Bank' ? null : mono,
                              children: v,
                            }),
                          ],
                        },
                        k,
                      ),
                    ),
                  /* @__PURE__ */ jsx('div', {
                    className: 'col-span-2 mt-1',
                    children: /* @__PURE__ */ jsxs('p', {
                      className: 'text-[10px] text-slate-400 leading-snug',
                      children: [
                        'Reference ',
                        invoice.invoice_number,
                        ' on payment.',
                        d.seller.email ? ` ${d.seller.email}` : '',
                        d.seller.phone ? ` \xB7 ${d.seller.phone}` : '',
                      ],
                    }),
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'text-center shrink-0',
                children: [
                  /* @__PURE__ */ jsx(PayQR, { url: d.payUrl, size: 72 }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[8.5px] tracking-[0.15em] uppercase text-slate-400 mt-2',
                    children: 'Scan to pay',
                  }),
                ],
              }),
            ],
          }),
        }),
    ],
  });
}
function TplBold(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  return /* @__PURE__ */ jsxs('div', {
    className: 'bg-white text-slate-900 flex flex-col pb-[44px]',
    style: { ...sans, minHeight: '100%' },
    children: [
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[48px] pt-[40px] pb-7 text-white',
        style: { background: '#0f172a' },
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'flex items-start justify-between gap-6',
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'flex items-center gap-3 min-w-0',
                children: [
                  /* @__PURE__ */ jsx(BrandMark, { seller: d.seller, size: 40, dark: false }),
                  /* @__PURE__ */ jsxs('div', {
                    className: 'min-w-0',
                    children: [
                      /* @__PURE__ */ jsx('p', {
                        className: 'text-[16px] font-extrabold tracking-tight leading-none truncate',
                        children: d.seller.name,
                      }),
                      d.seller.abn &&
                        /* @__PURE__ */ jsxs('p', {
                          className: 'text-[10.5px] text-slate-400 mt-1',
                          children: ['ABN ', d.seller.abn],
                        }),
                    ],
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('span', {
                className:
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] shrink-0',
                style: { background: st.ink, color: '#fff' },
                children: [
                  /* @__PURE__ */ jsx('span', { className: 'w-1.5 h-1.5 rounded-full bg-white/90' }),
                  st.short,
                ],
              }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'mt-7 flex items-end justify-between gap-6',
            children: [
              /* @__PURE__ */ jsxs('div', {
                children: [
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[10px] tracking-[0.2em] uppercase text-slate-400',
                    children: d.paid ? 'Amount paid' : 'Amount due',
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[52px] leading-[0.9] font-extrabold tracking-tight tabular-nums mt-1.5',
                    children: aud(d.paid ? d.total : d.balance),
                  }),
                  /* @__PURE__ */ jsxs('p', {
                    className: 'text-[11px] text-slate-400 mt-2',
                    children: [d.dueNoteShort ? `${d.dueNoteShort} \xB7 ` : '', 'GST included'],
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'text-right text-[11px] leading-relaxed shrink-0',
                children: [
                  /* @__PURE__ */ jsxs('p', {
                    className: 'text-slate-400',
                    children: [
                      'Invoice',
                      ' ',
                      /* @__PURE__ */ jsx('span', {
                        className: 'text-white font-semibold',
                        style: mono,
                        children: invoice.invoice_number,
                      }),
                    ],
                  }),
                  /* @__PURE__ */ jsxs('p', {
                    className: 'text-slate-400',
                    children: [
                      'Issued ',
                      /* @__PURE__ */ jsx('span', {
                        className: 'text-white',
                        children: fmtDate(invoice.issue_date),
                      }),
                    ],
                  }),
                  /* @__PURE__ */ jsxs('p', {
                    className: 'text-slate-400',
                    children: [
                      'Due ',
                      /* @__PURE__ */ jsx('span', {
                        className: 'text-white',
                        children: fmtDate(invoice.due_date),
                      }),
                    ],
                  }),
                  invoice.terms &&
                    /* @__PURE__ */ jsxs('p', {
                      className: 'text-slate-400',
                      children: [
                        'Terms ',
                        /* @__PURE__ */ jsx('span', { className: 'text-white', children: invoice.terms }),
                      ],
                    }),
                ],
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[48px] py-6 grid grid-cols-2 gap-6',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'rounded-xl p-4',
            style: { background: '#F8FAFC' },
            children: [
              /* @__PURE__ */ jsx(Micro, { children: 'Billed to' }),
              /* @__PURE__ */ jsx('p', { className: 'text-[14px] font-bold mt-1.5', children: d.buyer.name }),
              d.buyer.addr.length > 0 &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11.5px] text-slate-600 mt-1 leading-snug',
                  children: d.buyer.addr.join(', '),
                }),
              d.buyer.email &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11px] text-slate-500 mt-0.5',
                  children: d.buyer.email,
                }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'rounded-xl p-4',
            style: { background: '#F8FAFC' },
            children: [
              /* @__PURE__ */ jsx(Micro, { children: 'Remit to' }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[14px] font-bold mt-1.5',
                children: d.seller.name,
              }),
              d.seller.addr.length > 0 &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11.5px] text-slate-600 mt-1 leading-snug',
                  children: d.seller.addr.join(', '),
                }),
              (d.seller.email || d.seller.phone) &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11px] text-slate-500 mt-0.5',
                  children: [d.seller.email, d.seller.phone].filter(Boolean).join(' \xB7 '),
                }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'px-[48px]',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'grid grid-cols-[1fr_50px_96px_84px_104px] gap-3 px-4 pb-2',
            children: [
              /* @__PURE__ */ jsx(Micro, { children: 'Description' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Qty' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Unit' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'GST' }),
              /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Amount' }),
            ],
          }),
          /* @__PURE__ */ jsx('div', {
            className: 'space-y-1.5',
            children: d.rows.map((r2, i) =>
              /* @__PURE__ */ jsxs(
                'div',
                {
                  className:
                    'grid grid-cols-[1fr_50px_96px_84px_104px] gap-3 items-center rounded-xl px-4 py-2',
                  style: { background: '#F8FAFC' },
                  children: [
                    /* @__PURE__ */ jsxs('div', {
                      className: 'flex items-center gap-3 min-w-0',
                      children: [
                        /* @__PURE__ */ jsx(LineThumb, { name: r2.name, className: 'rounded-lg w-8 h-8' }),
                        /* @__PURE__ */ jsxs('div', {
                          className: 'min-w-0',
                          children: [
                            /* @__PURE__ */ jsx('p', {
                              className: 'text-[12.5px] font-semibold truncate',
                              children: r2.name,
                            }),
                            r2.sku &&
                              /* @__PURE__ */ jsx('p', {
                                className: 'text-[10px] text-slate-400 truncate',
                                style: mono,
                                children: r2.sku,
                              }),
                          ],
                        }),
                      ],
                    }),
                    /* @__PURE__ */ jsx('p', {
                      className: 'text-[12px] text-right tabular-nums text-slate-600',
                      children: r2.qty,
                    }),
                    /* @__PURE__ */ jsx('p', {
                      className: 'text-[12px] text-right tabular-nums text-slate-600',
                      children: r2.unit === 0 ? '\u2014' : audPlain(r2.unit),
                    }),
                    /* @__PURE__ */ jsx('p', {
                      className: 'text-[12px] text-right tabular-nums text-slate-500',
                      children: r2.amount === 0 ? '\u2014' : audPlain(r2.gst),
                    }),
                    /* @__PURE__ */ jsx('p', {
                      className: 'text-[12.5px] text-right tabular-nums font-bold',
                      children: r2.amount === 0 ? 'Free' : audPlain(r2.amount),
                    }),
                  ],
                },
                i,
              ),
            ),
          }),
        ],
      }),
      /* @__PURE__ */ jsx('div', {
        className: 'px-[48px] pt-5 flex justify-end',
        children: /* @__PURE__ */ jsxs('div', {
          className: 'w-[280px]',
          children: [
            [
              ['Subtotal (ex GST)', aud(d.subtotal)],
              ['GST 10%', aud(d.gst)],
            ].map(([k, v]) =>
              /* @__PURE__ */ jsxs(
                'div',
                {
                  className: 'flex justify-between py-1',
                  children: [
                    /* @__PURE__ */ jsx('span', { className: 'text-[11.5px] text-slate-500', children: k }),
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[12.5px] tabular-nums font-medium',
                      children: v,
                    }),
                  ],
                },
                k,
              ),
            ),
            /* @__PURE__ */ jsxs('div', {
              className: 'flex items-center justify-between px-4 py-3 mt-2 rounded-xl text-white',
              style: { background: '#0f172a' },
              children: [
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[12px] font-bold uppercase tracking-wide',
                  children: 'Balance due',
                }),
                /* @__PURE__ */ jsx('span', {
                  className: 'text-[19px] font-extrabold tabular-nums',
                  children: aud(d.balance),
                }),
              ],
            }),
          ],
        }),
      }),
      /* @__PURE__ */ jsx('div', { className: 'mt-auto' }),
      d.hasPay &&
        !d.paid &&
        /* @__PURE__ */ jsx('div', {
          className: 'px-[48px] pt-6',
          children: /* @__PURE__ */ jsxs('div', {
            className: 'rounded-2xl p-5 flex items-center justify-between gap-6',
            style: { background: st.soft, border: `1px solid ${st.line}` },
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'grid grid-cols-2 gap-x-8 gap-y-1 flex-1',
                children: [
                  d.hasEft &&
                    /* @__PURE__ */ jsxs('div', {
                      children: [
                        /* @__PURE__ */ jsx(Micro, { style: { color: st.ink }, children: 'Bank transfer' }),
                        /* @__PURE__ */ jsx('p', {
                          className: 'text-[11.5px] text-slate-700 mt-1.5',
                          style: mono,
                          children: [d.pay.bsb && `BSB ${d.pay.bsb}`, d.pay.acct]
                            .filter(Boolean)
                            .join(' \xB7 '),
                        }),
                        /* @__PURE__ */ jsxs('p', {
                          className: 'text-[10.5px] text-slate-500',
                          style: mono,
                          children: ['Ref ', d.pay.ref],
                        }),
                      ],
                    }),
                  d.hasBpay &&
                    /* @__PURE__ */ jsxs('div', {
                      children: [
                        /* @__PURE__ */ jsx(Micro, { style: { color: st.ink }, children: 'BPAY\xAE' }),
                        /* @__PURE__ */ jsxs('p', {
                          className: 'text-[11.5px] text-slate-700 mt-1.5',
                          style: mono,
                          children: ['Biller ', d.pay.billerCode],
                        }),
                        /* @__PURE__ */ jsxs('p', {
                          className: 'text-[10.5px] text-slate-500',
                          style: mono,
                          children: ['Ref ', d.pay.ref],
                        }),
                      ],
                    }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'flex items-center gap-3 pl-6 border-l',
                style: { borderColor: st.line },
                children: [
                  /* @__PURE__ */ jsx('div', {
                    className: 'p-1.5 rounded-lg bg-white border border-slate-200',
                    children: /* @__PURE__ */ jsx(PayQR, { url: d.payUrl, size: 68, fg: st.ink }),
                  }),
                  /* @__PURE__ */ jsxs('div', {
                    children: [
                      /* @__PURE__ */ jsx(Micro, { style: { color: st.ink }, children: 'Scan to pay' }),
                      /* @__PURE__ */ jsxs('p', {
                        className: 'text-[10px] text-slate-500 mt-1.5 leading-snug max-w-[120px]',
                        style: mono,
                        children: ['Ref ', d.pay.ref],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        }),
    ],
  });
}
function TplSidebar(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  return /* @__PURE__ */ jsxs('div', {
    className: 'bg-white text-slate-900 grid',
    style: { ...sans, gridTemplateColumns: '248px 1fr', minHeight: '100%' },
    children: [
      /* @__PURE__ */ jsxs('aside', {
        className: 'text-white px-7 py-[44px] flex flex-col',
        style: { background: '#0f172a' },
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'flex items-center gap-2.5',
            children: [
              /* @__PURE__ */ jsx(BrandMark, { seller: d.seller, size: 36, dark: false }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[14px] font-bold tracking-tight leading-tight',
                children: d.seller.name,
              }),
            ],
          }),
          d.seller.addr.length > 0 &&
            /* @__PURE__ */ jsx('div', {
              className: 'mt-5 space-y-0.5 text-[10.5px] text-slate-400 leading-relaxed',
              children: d.seller.addr.map((l, i) => /* @__PURE__ */ jsx('p', { children: l }, i)),
            }),
          d.seller.abn &&
            /* @__PURE__ */ jsxs('p', {
              className: 'text-[10.5px] text-slate-400 mt-1.5',
              style: mono,
              children: ['ABN ', d.seller.abn],
            }),
          /* @__PURE__ */ jsxs('div', {
            className: 'mt-7 pt-6 border-t border-white/10',
            children: [
              /* @__PURE__ */ jsx('p', {
                className: 'text-[9px] tracking-[0.2em] uppercase text-slate-500',
                children: 'Billed to',
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[13px] font-semibold mt-2',
                children: d.buyer.name,
              }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[10.5px] text-slate-400 mt-1 leading-relaxed',
                children: d.buyer.addr.map((l, i) => /* @__PURE__ */ jsx('p', { children: l }, i)),
              }),
              d.buyer.email &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[10px] text-slate-500 mt-1.5',
                  children: d.buyer.email,
                }),
            ],
          }),
          d.hasPay &&
            /* @__PURE__ */ jsxs('div', {
              className: 'mt-7 pt-6 border-t border-white/10',
              children: [
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[9px] tracking-[0.2em] uppercase text-slate-500',
                  children: 'Payment',
                }),
                /* @__PURE__ */ jsx('dl', {
                  className: 'mt-2 space-y-1 text-[10.5px]',
                  children: [
                    d.pay.bsb && ['BSB', d.pay.bsb],
                    d.pay.acct && ['Account', d.pay.acct],
                    d.hasBpay && ['BPAY', d.pay.billerCode],
                    ['Ref', d.pay.ref],
                  ]
                    .filter(Boolean)
                    .map(([k, v]) =>
                      /* @__PURE__ */ jsxs(
                        'div',
                        {
                          className: 'flex justify-between gap-2',
                          children: [
                            /* @__PURE__ */ jsx('dt', { className: 'text-slate-500', children: k }),
                            /* @__PURE__ */ jsx('dd', {
                              className: 'text-slate-200',
                              style: mono,
                              children: v,
                            }),
                          ],
                        },
                        k,
                      ),
                    ),
                }),
              ],
            }),
          /* @__PURE__ */ jsxs('div', {
            className: 'mt-auto pt-7 flex items-center gap-3',
            children: [
              /* @__PURE__ */ jsx('div', {
                className: 'p-1.5 rounded-lg bg-white',
                children: /* @__PURE__ */ jsx(PayQR, { url: d.payUrl, size: 62 }),
              }),
              /* @__PURE__ */ jsxs('div', {
                children: [
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[9px] tracking-[0.18em] uppercase text-slate-500',
                    children: 'Scan to pay',
                  }),
                  /* @__PURE__ */ jsxs('p', {
                    className: 'text-[9.5px] text-slate-400 mt-1 leading-snug',
                    style: mono,
                    children: ['Ref ', d.pay.ref],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('main', {
        className: 'px-9 py-[44px] flex flex-col',
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'flex items-start justify-between gap-4',
            children: [
              /* @__PURE__ */ jsxs('div', {
                children: [
                  /* @__PURE__ */ jsx('h1', {
                    className: 'text-[30px] font-extrabold tracking-tight leading-none',
                    children: 'Tax Invoice',
                  }),
                  /* @__PURE__ */ jsx('p', {
                    className: 'text-[11px] text-slate-400 mt-2',
                    style: mono,
                    children: invoice.invoice_number,
                  }),
                ],
              }),
              /* @__PURE__ */ jsx(StatusStamp, { st }),
            ],
          }),
          /* @__PURE__ */ jsx('div', {
            className: 'grid grid-cols-3 gap-3 mt-6',
            children: [
              ['Issued', fmtDate(invoice.issue_date)],
              ['Due', fmtDate(invoice.due_date)],
              ['Terms', invoice.terms || '\u2014'],
            ].map(([k, v]) =>
              /* @__PURE__ */ jsxs(
                'div',
                {
                  className: 'rounded-lg px-3 py-2.5',
                  style: { background: '#F8FAFC' },
                  children: [
                    /* @__PURE__ */ jsx('p', {
                      className: 'text-[9.5px] tracking-[0.15em] uppercase text-slate-400',
                      children: k,
                    }),
                    /* @__PURE__ */ jsx('p', { className: 'text-[12.5px] font-semibold mt-1', children: v }),
                  ],
                },
                k,
              ),
            ),
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'mt-7',
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'grid grid-cols-[1fr_44px_92px_96px] gap-2.5 pb-2 border-b-2 border-slate-900',
                children: [
                  /* @__PURE__ */ jsx(Micro, { children: 'Description' }),
                  /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Qty' }),
                  /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Unit' }),
                  /* @__PURE__ */ jsx(Micro, { style: { textAlign: 'right' }, children: 'Amount' }),
                ],
              }),
              d.rows.map((r2, i) =>
                /* @__PURE__ */ jsxs(
                  'div',
                  {
                    className:
                      'grid grid-cols-[1fr_44px_92px_96px] gap-2.5 py-2 items-center border-b border-slate-100',
                    children: [
                      /* @__PURE__ */ jsxs('div', {
                        className: 'min-w-0',
                        children: [
                          /* @__PURE__ */ jsx('p', {
                            className: 'text-[12px] font-semibold truncate',
                            children: r2.name,
                          }),
                          r2.sku &&
                            /* @__PURE__ */ jsx('p', {
                              className: 'text-[10px] text-slate-400 truncate',
                              style: mono,
                              children: r2.sku,
                            }),
                        ],
                      }),
                      /* @__PURE__ */ jsx('p', {
                        className: 'text-[11.5px] text-right tabular-nums text-slate-600',
                        children: r2.qty,
                      }),
                      /* @__PURE__ */ jsx('p', {
                        className: 'text-[11.5px] text-right tabular-nums text-slate-600',
                        children: r2.unit === 0 ? '\u2014' : audPlain(r2.unit),
                      }),
                      /* @__PURE__ */ jsx('p', {
                        className: 'text-[12px] text-right tabular-nums font-semibold',
                        children: r2.amount === 0 ? 'Free' : audPlain(r2.amount),
                      }),
                    ],
                  },
                  i,
                ),
              ),
            ],
          }),
          /* @__PURE__ */ jsx('div', {
            className: 'flex justify-end mt-5',
            children: /* @__PURE__ */ jsxs('div', {
              className: 'w-[240px]',
              children: [
                /* @__PURE__ */ jsxs('div', {
                  className: 'flex justify-between py-1',
                  children: [
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[11.5px] text-slate-500',
                      children: 'Subtotal (ex GST)',
                    }),
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[12px] tabular-nums font-medium',
                      children: aud(d.subtotal),
                    }),
                  ],
                }),
                /* @__PURE__ */ jsxs('div', {
                  className: 'flex justify-between py-1',
                  children: [
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[11.5px] text-slate-500',
                      children: 'GST 10%',
                    }),
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[12px] tabular-nums font-medium',
                      children: aud(d.gst),
                    }),
                  ],
                }),
                /* @__PURE__ */ jsxs('div', {
                  className: 'flex justify-between py-2 mt-1 border-t-2 border-slate-900',
                  children: [
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[12px] font-bold uppercase tracking-wide',
                      children: 'Total',
                    }),
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[17px] font-extrabold tabular-nums',
                      children: aud(d.total),
                    }),
                  ],
                }),
                /* @__PURE__ */ jsxs('div', {
                  className: 'flex items-center justify-between px-3 py-2 mt-1.5 rounded-lg',
                  style: { background: st.soft },
                  children: [
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[11.5px] font-bold uppercase tracking-wide',
                      style: { color: st.ink },
                      children: 'Balance due',
                    }),
                    /* @__PURE__ */ jsx('span', {
                      className: 'text-[14px] font-extrabold tabular-nums',
                      style: { color: st.ink },
                      children: aud(d.balance),
                    }),
                  ],
                }),
              ],
            }),
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'mt-auto pt-6',
            children: [
              d.dueNoteShort &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[11px] font-semibold',
                  style: { color: st.ink },
                  children: d.dueNoteShort,
                }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[10.5px] text-slate-400 mt-1.5 leading-snug whitespace-pre-wrap',
                children:
                  d.footer ||
                  `Please include reference ${invoice.invoice_number} with payment. This is a valid tax invoice for GST purposes.`,
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function TplPremium(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  const PAPER = '#FBF8F2',
    INK = '#2A2520',
    LINE = '#E4DCCD';
  return /* @__PURE__ */ jsxs('div', {
    className: 'flex flex-col items-center px-[72px] py-[30px]',
    style: { ...sans, background: PAPER, color: INK, minHeight: '100%' },
    children: [
      /* @__PURE__ */ jsx('div', {
        className: 'w-12 h-12 rounded-full flex items-center justify-center',
        style: { border: `1.5px solid ${INK}` },
        children: /* @__PURE__ */ jsx(Mark, { size: 22, stroke: INK, sw: 1.6 }),
      }),
      /* @__PURE__ */ jsx('h1', {
        className: 'text-[24px] tracking-[0.06em] mt-4 text-center',
        style: { ...serif, fontWeight: 500 },
        children: d.seller.name,
      }),
      /* @__PURE__ */ jsx('div', { className: 'w-10 h-px mt-5', style: { background: LINE } }),
      /* @__PURE__ */ jsx('p', {
        className: 'text-[11px] tracking-[0.3em] uppercase mt-5',
        style: { color: '#9C8F7A' },
        children: 'Tax Invoice',
      }),
      /* @__PURE__ */ jsx('p', {
        className: 'text-[12px] mt-1.5',
        style: mono,
        children: invoice.invoice_number,
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'w-full grid grid-cols-2 gap-8 mt-6',
        style: { maxWidth: 520 },
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'text-right pr-8',
            style: { borderRight: `1px solid ${LINE}` },
            children: [
              /* @__PURE__ */ jsx('p', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase',
                style: { color: '#9C8F7A' },
                children: 'From',
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[13px] font-semibold mt-2',
                style: serif,
                children: d.seller.name,
              }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[10.5px] mt-1 leading-relaxed',
                style: { color: '#7A6F5C' },
                children: d.seller.addr.map((l, j) => /* @__PURE__ */ jsx('p', { children: l }, j)),
              }),
              d.seller.abn &&
                /* @__PURE__ */ jsxs('p', {
                  className: 'text-[9.5px] mt-1.5',
                  style: { ...mono, color: '#9C8F7A' },
                  children: ['ABN ', d.seller.abn],
                }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'text-left pl-8',
            children: [
              /* @__PURE__ */ jsx('p', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase',
                style: { color: '#9C8F7A' },
                children: 'Billed to',
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[13px] font-semibold mt-2',
                style: serif,
                children: d.buyer.name,
              }),
              /* @__PURE__ */ jsx('div', {
                className: 'text-[10.5px] mt-1 leading-relaxed',
                style: { color: '#7A6F5C' },
                children: d.buyer.addr.map((l, j) => /* @__PURE__ */ jsx('p', { children: l }, j)),
              }),
              /* @__PURE__ */ jsxs('p', {
                className: 'text-[9.5px] mt-1.5',
                style: { ...mono, color: '#9C8F7A' },
                children: ['Due ', fmtDate(invoice.due_date)],
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'w-full mt-6',
        style: { maxWidth: 560 },
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'flex items-center justify-between pb-2.5',
            style: { borderBottom: `1.5px solid ${INK}` },
            children: [
              /* @__PURE__ */ jsx('span', {
                className: 'text-[9.5px] tracking-[0.2em] uppercase',
                style: { color: '#9C8F7A' },
                children: 'Description',
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'flex gap-8',
                children: [
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[9.5px] tracking-[0.2em] uppercase w-12 text-right',
                    style: { color: '#9C8F7A' },
                    children: 'Qty',
                  }),
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[9.5px] tracking-[0.2em] uppercase w-24 text-right',
                    style: { color: '#9C8F7A' },
                    children: 'Amount',
                  }),
                ],
              }),
            ],
          }),
          d.rows.map((r2, i) =>
            /* @__PURE__ */ jsxs(
              'div',
              {
                className: 'flex items-center justify-between py-2.5',
                style: { borderBottom: `1px solid ${LINE}` },
                children: [
                  /* @__PURE__ */ jsxs('div', {
                    children: [
                      /* @__PURE__ */ jsx('p', {
                        className: 'text-[12.5px] font-medium',
                        style: serif,
                        children: r2.name,
                      }),
                      r2.sku &&
                        /* @__PURE__ */ jsx('p', {
                          className: 'text-[9.5px] mt-0.5',
                          style: { ...mono, color: '#9C8F7A' },
                          children: r2.sku,
                        }),
                    ],
                  }),
                  /* @__PURE__ */ jsxs('div', {
                    className: 'flex gap-8 items-baseline',
                    children: [
                      /* @__PURE__ */ jsx('span', {
                        className: 'text-[12px] tabular-nums w-12 text-right',
                        style: { color: '#7A6F5C' },
                        children: r2.qty,
                      }),
                      /* @__PURE__ */ jsx('span', {
                        className: 'text-[12.5px] tabular-nums w-24 text-right',
                        style: serif,
                        children: r2.amount === 0 ? 'Complimentary' : audPlain(r2.amount),
                      }),
                    ],
                  }),
                ],
              },
              i,
            ),
          ),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'mt-6 w-full flex flex-col items-center',
        style: { maxWidth: 560 },
        children: [
          /* @__PURE__ */ jsxs('div', {
            className: 'w-[240px] space-y-1.5',
            children: [
              /* @__PURE__ */ jsxs('div', {
                className: 'flex justify-between',
                children: [
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[11px]',
                    style: { color: '#7A6F5C' },
                    children: 'Subtotal (ex GST)',
                  }),
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[12px] tabular-nums',
                    children: audPlain(d.subtotal),
                  }),
                ],
              }),
              /* @__PURE__ */ jsxs('div', {
                className: 'flex justify-between',
                children: [
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[11px]',
                    style: { color: '#7A6F5C' },
                    children: 'GST 10%',
                  }),
                  /* @__PURE__ */ jsx('span', {
                    className: 'text-[12px] tabular-nums',
                    children: audPlain(d.gst),
                  }),
                ],
              }),
            ],
          }),
          /* @__PURE__ */ jsx('div', { className: 'w-10 h-px my-4', style: { background: LINE } }),
          /* @__PURE__ */ jsx('p', {
            className: 'text-[10px] tracking-[0.25em] uppercase',
            style: { color: '#9C8F7A' },
            children: d.paid ? 'Paid in full' : 'Amount due',
          }),
          /* @__PURE__ */ jsx('p', {
            className: 'text-[40px] leading-none tracking-tight mt-2 tabular-nums',
            style: { ...serif, fontWeight: 500 },
            children: aud(d.paid ? d.total : d.balance),
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5',
            style: { border: `1px solid ${st.line}`, background: st.soft },
            children: [
              /* @__PURE__ */ jsx('span', {
                className: 'w-1.5 h-1.5 rounded-full',
                style: { background: st.ink },
              }),
              /* @__PURE__ */ jsx('span', {
                className: 'text-[10px] font-bold uppercase tracking-[0.18em]',
                style: { color: st.ink },
                children: st.short,
              }),
              d.dueNoteShort &&
                /* @__PURE__ */ jsxs('span', {
                  className: 'text-[10px]',
                  style: { color: st.ink },
                  children: ['\xB7 ', d.dueNoteShort],
                }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ jsxs('div', {
        className: 'mt-auto w-full flex items-end justify-between gap-8 pt-6',
        style: { maxWidth: 560 },
        children: [
          /* @__PURE__ */ jsxs('div', {
            children: [
              d.hasPay &&
                /* @__PURE__ */ jsxs(Fragment, {
                  children: [
                    /* @__PURE__ */ jsx('p', {
                      className: 'text-[9.5px] tracking-[0.2em] uppercase',
                      style: { color: '#9C8F7A' },
                      children: 'Payment',
                    }),
                    d.pay.account &&
                      /* @__PURE__ */ jsx('p', {
                        className: 'text-[11px] mt-2',
                        style: { color: '#7A6F5C' },
                        children: d.pay.account,
                      }),
                    d.hasEft &&
                      /* @__PURE__ */ jsx('p', {
                        className: 'text-[11px]',
                        style: { ...mono, color: INK },
                        children: [d.pay.bsb && `BSB ${d.pay.bsb}`, d.pay.acct]
                          .filter(Boolean)
                          .join(' \xB7 '),
                      }),
                    d.hasBpay &&
                      /* @__PURE__ */ jsxs('p', {
                        className: 'text-[11px]',
                        style: { ...mono, color: INK },
                        children: ['BPAY ', d.pay.billerCode],
                      }),
                  ],
                }),
              d.footer &&
                /* @__PURE__ */ jsx('p', {
                  className: 'text-[10px] mt-2 italic leading-snug max-w-[260px]',
                  style: { ...serif, color: '#9C8F7A' },
                  children: d.footer,
                }),
            ],
          }),
          /* @__PURE__ */ jsxs('div', {
            className: 'text-center shrink-0',
            children: [
              /* @__PURE__ */ jsx('div', {
                className: 'p-1.5 rounded-lg bg-white',
                style: { border: `1px solid ${LINE}` },
                children: /* @__PURE__ */ jsx(PayQR, { url: d.payUrl, size: 66, fg: INK }),
              }),
              /* @__PURE__ */ jsx('p', {
                className: 'text-[8.5px] tracking-[0.15em] uppercase mt-2',
                style: { color: '#9C8F7A' },
                children: 'Scan to pay',
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
var TEMPLATE_COMPONENTS = {
  editorial: TplEditorial,
  corporate: TplCorporate,
  minimal: TplMinimal,
  bold: TplBold,
  sidebar: TplSidebar,
  premium: TplPremium,
};
function InvoiceTemplate({ template, ...props }) {
  const T = TEMPLATE_COMPONENTS[template] || TplEditorial;
  return /* @__PURE__ */ jsx(T, { ...props });
}
var SAMPLE_INVOICE = {
  invoice_number: 'INV-0042',
  status: 'sent',
  issue_date: '2026-06-15',
  due_date: '2026-07-15',
  terms: 'Net 30',
  customer_name: 'Atlas Coffee Co.',
  customer_email: 'accounts@atlascoffee.com.au',
  customer_address: 'Shop 2, 188 Crown Street\nSurry Hills NSW 2010',
  subtotal: 1045,
  gst_total: 104.5,
  total: 1149.5,
  paid_amount: 0,
  notes: '',
  items: [
    {
      id: 's1',
      description: 'House Blend \u2014 1kg',
      sku: 'EB-HB-1K',
      quantity: 20,
      rate: 34,
      amount: 680,
      gst_status: 'gst',
      gst_amount: 68,
    },
    {
      id: 's2',
      description: 'Single Origin Ethiopia \u2014 1kg',
      sku: 'EB-ET-1K',
      quantity: 5,
      rate: 42,
      amount: 210,
      gst_status: 'gst',
      gst_amount: 21,
    },
    {
      id: 's3',
      description: 'Refrigerated freight \u2014 NSW metro',
      sku: null,
      quantity: 1,
      rate: 45,
      amount: 45,
      gst_status: 'gst',
      gst_amount: 4.5,
    },
    {
      id: 's4',
      description: 'Cold brew bottles \u2014 case of 12',
      sku: 'OM-C12',
      quantity: 8,
      rate: 13.75,
      amount: 110,
      gst_status: 'gst',
      gst_amount: 11,
    },
  ],
};
export { INVOICE_TEMPLATES, InvoiceTemplate, SAMPLE_INVOICE };
