// Puts pages in reading order. Photos come roughly in order, but one can be
// misplaced: the printed page numbers decide. A page with no printed number
// (a title page, a blurry one) stays right after the page it followed.

export function orderPages(pages) {
  const pageGroups = [];
  for (const page of pages) {
    if (page.pageNumber === null && pageGroups.length > 0) {
      pageGroups.at(-1).push(page);
    } else {
      pageGroups.push([page]);
    }
  }
  return pageGroups.toSorted((first, second) => sortKeyOf(first) - sortKeyOf(second)).flat();
}

// A gap is a run of page numbers no page carries. The unnumbered photos found
// between its two neighbors are probably some of those pages (title pages,
// page numbers too faint to read); the others may be blank or missing.
export function findPageGaps(orderedPages) {
  const pageGaps = [];
  let previousPageNumber = null;
  let unnumberedPhotoNames = [];
  for (const page of orderedPages) {
    if (page.pageNumber === null) {
      unnumberedPhotoNames.push(page.photoName);
      continue;
    }
    if (previousPageNumber !== null && page.pageNumber > previousPageNumber + 1) {
      pageGaps.push({
        firstPageNumber: previousPageNumber + 1,
        lastPageNumber: page.pageNumber - 1,
        unnumberedPhotoNames,
      });
    }
    previousPageNumber = page.pageNumber;
    unnumberedPhotoNames = [];
  }
  return pageGaps;
}

// Leading unnumbered pages (title page, cast list) come first.
function sortKeyOf(pageGroup) {
  return pageGroup[0].pageNumber ?? -Infinity;
}
