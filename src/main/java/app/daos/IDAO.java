package app.daos;

import java.util.Set;

public interface IDAO <T, ID>{
    T save(T t);
    Set<T> get();
    T getByID(ID id);
    T update(T t);
    void delete(T t);
}
