import { describe,expect,it } from 'vitest'
import { mapHadith } from '../src/features/hadith/api/hadith'
const fixture={id:1,arabic:{text:'TEST ONLY',full:'FULL TEST ONLY'},source:{grade:null,reference:'TEST REFERENCE'},url:'https://hadithshare.com/ar/card/test'}
describe('HadithShare mapping',()=>{
 it('preserves full text and does not infer a grade',()=>{const item=mapHadith(fixture);expect(item.text).toBe(fixture.arabic.full);expect(item.grade).toBeNull();expect(item.complete).toBe(true)})
 it('labels partial text as incomplete',()=>{expect(mapHadith({...fixture,arabic:{text:'TEST ONLY'}}).complete).toBe(false)})
 it('rejects malformed data',()=>{expect(()=>mapHadith({id:1})).toThrow()})
 it('rejects unsafe source links',()=>{expect(()=>mapHadith({...fixture,url:'javascript:alert(1)'})).toThrow()})
})
