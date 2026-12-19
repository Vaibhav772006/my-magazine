/**
 * Shared Article Repository Helper (Node.js & Browser)
 * Loads and merges js/featured-stories.json and js/beyond-business.json,
 * applies section defaults, date-based scheduling, and consistent newest-first ordering.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.EmpireArticles = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  function isArticlePublished(article, nowMs) {
    if (!article || article.visible === false) return false;
    var raw = article.publishAt !== undefined ? article.publishAt
      : (article.scheduledDate !== undefined ? article.scheduledDate : article.visibleAfter);
    if (raw === undefined || raw === null) return true;
    var trimmed = String(raw).trim();
    if (!trimmed) return true;
    var match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
    if (!match) return false;
    var y = Number(match[1]), m = Number(match[2]), d = Number(match[3]);
    var check = new Date(Date.UTC(y, m - 1, d));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== m || check.getUTCDate() !== d) {
      return false;
    }
    var ms = typeof nowMs === 'number' ? nowMs : Date.now();
    var todayStr = new Date(ms).toISOString().slice(0, 10);
    return todayStr >= (match[1] + '-' + match[2] + '-' + match[3]);
  }

  function flattenItems(items, out) {
    if (!Array.isArray(items)) return out;
    for (var i = 0; i < items.length; i++) {
      if (Array.isArray(items[i])) {
        flattenItems(items[i], out);
      } else if (items[i] && typeof items[i] === 'object') {
        out.push(items[i]);
      }
    }
    return out;
  }

  function normalizeArticles(items, defaultSection) {
    var flat = flattenItems(items, []);
    return flat.map(function (item) {
      if (item.section) return item;
      return Object.assign({}, item, { section: defaultSection });
    });
  }

  function getSortDateKey(article) {
    if (!article) return '0000-00-00';
    var raw = article.publishAt || article.publishedDate || '';
    var match = String(raw).trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : '0000-00-00';
  }

  function mergeAndSortArticles(featuredItems, beyondItems) {
    var featured = normalizeArticles(featuredItems, 'featured-stories');
    var beyond = normalizeArticles(beyondItems, 'beyond-business');
    return featured.concat(beyond).sort(function (a, b) {
      var da = getSortDateKey(a);
      var db = getSortDateKey(b);
      if (da > db) return -1;
      if (da < db) return 1;
      return 0;
    });
  }

  function fetchJsonFile(filename) {
    var base = typeof document !== 'undefined' ? document.baseURI : '';
    var candidates = ['js/' + filename, '/js/' + filename, '../js/' + filename];
    function tryNext(idx) {
      if (idx >= candidates.length) {
        return Promise.reject(new Error('Could not load ' + filename));
      }
      var target = base ? new URL(candidates[idx], base).href : candidates[idx];
      return fetch(target).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).catch(function () {
        return tryNext(idx + 1);
      });
    }
    return tryNext(0);
  }

  function fetchArticles(options) {
    var sec = options && options.section ? String(options.section).toLowerCase().trim() : 'all';
    if (sec === 'featured-stories' || sec === 'featured stories') {
      return fetchJsonFile('featured-stories.json').then(function (items) {
        return normalizeArticles(items, 'featured-stories');
      });
    }
    if (sec === 'beyond-business' || sec === 'beyond business') {
      return fetchJsonFile('beyond-business.json').then(function (items) {
        return normalizeArticles(items, 'beyond-business');
      });
    }
    return Promise.all([
      fetchJsonFile('featured-stories.json'),
      fetchJsonFile('beyond-business.json')
    ]).then(function (results) {
      return mergeAndSortArticles(results[0], results[1]);
    });
  }

  function readJsonArraySync(fs, filePath) {
    if (!fs.existsSync(filePath)) return null;
    var raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  }

  function loadAllArticlesSync(rootDir, nowMs) {
    var fs = require('fs');
    var path = require('path');
    var featuredPath = path.join(rootDir, 'js', 'featured-stories.json');
    var beyondPath = path.join(rootDir, 'js', 'beyond-business.json');
    var featuredRaw = readJsonArraySync(fs, featuredPath);
    var beyondRaw = readJsonArraySync(fs, beyondPath);

    var featured = normalizeArticles(featuredRaw || [], 'featured-stories');
    var beyond = normalizeArticles(beyondRaw || [], 'beyond-business');
    var all = mergeAndSortArticles(featured, beyond);
    var published = all.filter(function (a) { return isArticlePublished(a, nowMs); });

    return {
      featured: featured,
      beyond: beyond,
      all: all,
      published: published
    };
  }

  return {
    isArticlePublished: isArticlePublished,
    normalizeArticles: normalizeArticles,
    mergeAndSortArticles: mergeAndSortArticles,
    fetchArticles: fetchArticles,
    loadAllArticlesSync: loadAllArticlesSync
  };
}));
