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

export function findMissingPageNumbers(pages) {
  const pageNumbers = new Set(pages.map((page) => page.pageNumber).filter(Number.isInteger));
  if (pageNumbers.size === 0) {
    return [];
  }
  const firstPageNumber = Math.min(...pageNumbers);
  const lastPageNumber = Math.max(...pageNumbers);
  const missingPageNumbers = [];
  for (let pageNumber = firstPageNumber; pageNumber <= lastPageNumber; pageNumber += 1) {
    if (!pageNumbers.has(pageNumber)) {
      missingPageNumbers.push(pageNumber);
    }
  }
  return missingPageNumbers;
}

// Leading unnumbered pages (title page, cast list) come first.
function sortKeyOf(pageGroup) {
  return pageGroup[0].pageNumber ?? -Infinity;
}
